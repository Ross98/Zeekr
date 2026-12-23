"""Monthly reference places with explicit parking estimates; no event/location writes."""
from collections import Counter, defaultdict

from .commute_tags import _distance
from .tracks import TrackStore
from .trip_endpoints import trip_endpoint_samples
from .trip_place_names import cached_names
from .parking_origin import parking_origin, short_trip_region_origin
from .parking_destination import parking_destination

from .trip_place_geometry import RADIUS_M, cell, NEIGHBOURS
from .place_regions import RegionIndex, circle_anchors


def _cluster_circles(rows, regions=()):
    """Fixed chronological anchors, nearest matching centre, no transitive chaining."""
    places, centers, buckets, assignments = [], [], defaultdict(list), {}
    regions_index=RegionIndex(regions)
    region_places={}
    for row in sorted(rows, key=lambda r: (r['time'], r['event_id'], r['side'])):
        point, key = row['point'], cell(row['point'])
        region=regions_index.pick(point)
        region_id=region['id'] if region else None
        nearby = [index for delta in NEIGHBOURS
                  for index in buckets.get(tuple(a+b for a,b in zip(key,delta)),())]
        matches = sorted((_distance(point, centers[i]), i) for i in nearby if places[i].get('name_region_id')==region_id)
        if region_id in region_places:
            index=region_places[region_id]
        elif matches and matches[0][0] <= RADIUS_M + 1e-7:
            index = matches[0][1]
        else:
            index = len(places)
            center=(region['body']['latitude'],region['body']['longitude']) if region else point
            centers.append(center); buckets[cell(center)].append(index)
            places.append(dict(id='place_'+str(index+1), label='参考地点 '+str(index+1),
                               latitude=center[0], longitude=center[1], departures=0, arrivals=0,
                               name_region_id=region_id))
        if region_id is not None:region_places[region_id]=index
        place = places[index]
        place['departures' if row['side']=='start' else 'arrivals'] += 1
        assignments.setdefault(row['event_id'], dict(start=None,end=None))[row['side']] = place['id']
    return dict(places=places, assignments=assignments)


def cluster_endpoints(rows, regions=()):
    """Build fixed circles first, then assign whole circles by polygon membership."""
    regions=list(regions)
    inferred = [r for r in rows if r.get('label_only')]
    base=_cluster_circles([r for r in rows if not r.get('label_only')],[dict(r,anchor_only=False) for r in circle_anchors(regions)])
    index=RegionIndex(regions)
    places=[];merged={};mapped={};centres={}
    for place in base['places']:
        centre=(place['latitude'],place['longitude'])
        centres[place['id']]=centre
        region=index.pick(centre)
        region_id=region['id'] if region else None
        target=merged.get(region_id) if region_id is not None else None
        if target is None:
            target=dict(place,id='place_'+str(len(places)+1),name_region_id=region_id,
                        departures=0,arrivals=0)
            places.append(target)
            if region_id is not None:merged[region_id]=target
        target['departures']+=place['departures'];target['arrivals']+=place['arrivals']
        mapped[place['id']]=target['id']
    assignments={};point_centres={}
    for event,pair in base['assignments'].items():
        assignments[event]={side:mapped[identity] if identity else None for side,identity in pair.items()}
        for side,identity in pair.items():
            if identity:point_centres[(event,side)]=centres[identity]
    # Attach inferred labels after fixed centres are final. They cannot move real points.
    for row in inferred:
        identity = row['region_id']
        if identity not in merged:
            lat, lon = row['point']
            merged[identity] = dict(id='place_'+str(len(places)+1), label='参考地点 '+str(len(places)+1),
                                    latitude=lat, longitude=lon, name_region_id=identity,
                                    departures=0, arrivals=0)
            places.append(merged[identity])
        target = merged[identity]
        side = row['side']
        target['departures' if side == 'start' else 'arrivals'] += 1
        assignments.setdefault(row['event_id'],dict(start=None,end=None))[side] = target['id']
        point_centres[(row['event_id'],side)] = row['point']
    return dict(places=places,assignments=assignments,point_centres=point_centres)


class TripPlaces:
    def __init__(self, database):
        self.tracks = TrackStore(database, readonly=True)

    def query(self, vehicle, events, regions=(), include_samples=False):
        observations = [];addresses={}
        regions = list(regions)
        region_index = RegionIndex(regions)
        if events and self.tracks.path.exists():
            with self.tracks.connect() as db:
                exists = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='observations'").fetchone()
                if exists:
                    addresses=cached_names(db,vehicle,events)
                    for event in events:
                        start, end = event['start_time'], event['end_time']
                        ordered = start is not None and end > start
                        first,last = trip_endpoint_samples(db,vehicle,start,end)
                        inferred_region = None
                        if first is None and ordered:
                            estimate = parking_origin(db, vehicle, event, region_index if regions else None)
                            if estimate:
                                first = estimate['sample_time'], estimate['point']
                                if estimate['source'] == 'same_region_parking':
                                    inferred_region = estimate['region_id']
                                event['start_place_evidence'] = {k: v for k, v in estimate.items() if k != 'point'}
                        if last is None:
                            estimate = parking_destination(db, vehicle, event)
                            if estimate:
                                last = estimate['sample_time'], estimate['point']
                                event['end_place_evidence'] = {k: v for k, v in estimate.items() if k != 'point'}
                        # A single shared sample cannot establish both boundaries.
                        end_evidence = last
                        if first and last and first[0] == last[0]:
                            first = last = None
                        for side, sample in (('start',first),('end',last)):
                            if sample:
                                row = dict(event_id=event['id'],side=side,time=sample[0],point=sample[1])
                                if side == 'start' and inferred_region:
                                    row.update(label_only=True, region_id=inferred_region)
                                observations.append(row)
                        if first is None and regions:
                            inferred = short_trip_region_origin(db, vehicle, event, region_index, end_evidence)
                            if inferred:
                                for side, position in (('start', first), ('end', last)):
                                    if position is None:
                                        event[side+'_place_evidence'] = {
                                            key: value for key, value in inferred.items() if key != 'point'}
                                        observations.append(dict(event_id=event['id'], side=side,
                                            time=inferred['sample_time'], point=inferred['point'], label_only=True, region_id=inferred['region_id']))
        result = cluster_endpoints(observations,regions)
        assignments = result.pop('assignments')
        point_centres=result.pop('point_centres')
        for sample in observations:sample['place_point']=point_centres[(sample['event_id'],sample['side'])]
        votes=defaultdict(Counter)
        by_id={p['id']:p for p in result['places']}
        for sample in observations:
            if sample.get('label_only'):continue
            candidate=addresses.get((sample['event_id'],sample['side']))
            place_id=assignments[sample['event_id']][sample['side']];place=by_id[place_id]
            if candidate and _distance(sample['point'],candidate['point'])<=RADIUS_M and _distance((place['latitude'],place['longitude']),candidate['point'])<=RADIUS_M:
                votes[place_id][candidate['label']]+=1
        for place_id,counts in votes.items():
            ranked=counts.most_common()
            by_id[place_id]['candidate_conflict']=len(ranked)>1
            if len(ranked)==1 or ranked[0][1]>ranked[1][1]:by_id[place_id]['address_label']=ranked[0][0]
        routes = Counter()
        unknown = Counter()
        for event in events:
            pair = assignments.get(event['id'], dict(start=None,end=None))
            event['start_place'], event['end_place'] = pair['start'], pair['end']
            for side in ('start','end'):
                if pair[side] is None: unknown[side] += 1
            if pair['start'] and pair['end']:
                routes[(pair['start'],pair['end'])] += 1
        if include_samples:
            result['_inferred_endpoints'] = [s for s in observations if s.get('label_only')]
        observations = [sample for sample in observations if not sample.get('label_only')]
        result['observed_points']=[dict(latitude=s['point'][0],longitude=s['point'][1],side=s['side']) for s in observations]
        if include_samples:result['_endpoints']=observations
        return dict(result,radius_m=RADIUS_M,unknown_departures=unknown['start'],unknown_arrivals=unknown['end'],
                    routes=[dict(start_place=a,end_place=b,count=count)
                            for (a,b),count in sorted(routes.items(),key=lambda item:(-item[1],item[0]))])
