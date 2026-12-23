"""Owner-scoped manual names and conservative local names for reference places."""
import hashlib
import json
import math

from .commute_tags import _distance
from .geocoding import is_trusted_location, named_place_name
from .usage_events import MAX_SUMMARY_BYTES
from .place_regions import RegionIndex, contains, overlaps, validate_polygon


def anchor_key(place):
    coordinate='%.7f,%.7f' % (place['latitude'],place['longitude'])
    return 'place_name_'+hashlib.sha256(coordinate.encode()).hexdigest()


def cached_names(db, vehicle, events):
    """Read already-resolved addresses only; never call a geocoder here."""
    result={}
    ids=[e['id'] for e in events]
    for offset in range(0,len(ids),100):
        batch=ids[offset:offset+100]
        rows=db.execute('SELECT id,summary FROM monitor_events WHERE vehicle=? AND id IN ('+
                        ','.join('?' for _ in batch)+') AND length(CAST(summary AS BLOB))<=?',
                        (vehicle,*batch,MAX_SUMMARY_BYTES)).fetchall()
        for identity,encoded in rows:
            try:summary=json.loads(encoded)
            except (TypeError,ValueError,RecursionError):continue
            if not isinstance(summary,dict):continue
            for side in ('start','end'):
                label=summary.get(side+'_address')
                if not isinstance(label,str) or not label.strip() or len(label)>100 or any(ord(c)<32 for c in label):continue
                location=summary.get(side+'_location')
                if not is_trusted_location(location):
                    reference=summary.get(side+'_location_reference')
                    if not isinstance(reference,dict):continue
                    age=reference.get('age_seconds')
                    if type(age) not in (int,float) or not math.isfinite(age) or not 0<=age<=300:continue
                    location=reference.get('location')
                if not is_trusted_location(location) or location['coordinate_system']!='WGS84（社区解释）':continue
                label=named_place_name(label)
                if not label or label in ('未知','位置未知'):continue
                result[(identity,side)]=dict(label=label if label.endswith('附近') else label+'附近',
                                          point=(location['latitude'],location['longitude']))
    return result


class TripPlaceNames:
    def __init__(self,store):self.store=store

    def regions(self,owner,vehicle):
        return [r for r in self.store.read(owner,vehicle,'place_names')['records'] if not r['deleted']]

    def apply(self,owner,vehicle,stats,rule):
        saved=self.store.read(owner,vehicle,'place_names')
        records=[r for r in saved['records'] if not r['deleted']]
        index=RegionIndex(records)
        by_id={r['id']:r for r in records}
        aliases={}
        if not rule.get('deleted'):
            for role in ('home','work'):
                configured=rule.get(role)
                matches=index.matches((configured['latitude'],configured['longitude'])) if configured else []
                if len(matches)==1:aliases[role]=matches[0]
        # A shared naming region cannot unambiguously identify both roles.
        if len(aliases)==2 and aliases['home']['id']==aliases['work']['id']:aliases={}
        for place in stats['places']:
            point=(place['latitude'],place['longitude'])
            place.update(name_key=anchor_key(place),name_source='reference',manual_name_id=None)
            # Preserve the region assigned to the representative circle centre.
            assigned=by_id.get(place.get('name_region_id'))
            nearby=[assigned] if assigned else index.matches(point)
            if len(nearby)>1 and any(r['body'].get('shape')=='polygon' for r in nearby):
                place['candidate_conflict']=True
                continue
            if nearby:
                record=nearby[0];body=record['body']
                place.update(label=body['name'],name_source='manual',manual_name_id=record['id'],
                             name_shape=body.get('shape','circle'),name_vertices=body.get('vertices'),
                             name_radius_m=body.get('radius_m',150))
                continue
            matches=[]
            if not rule.get('deleted'):
                for key,label in (('home','家'),('work','公司')):
                    region=rule.get(key)
                    if region and _distance(point,(region['latitude'],region['longitude']))<=region['radius_m']:
                        matches.append(label)
            if len(matches)==1:place.update(label=matches[0],name_source='commute');continue
            label=place.pop('address_label',None)
            if label:place.update(label=label,name_source='address')
        for place in stats['places']:
            place.pop('address_label',None)
            place.pop('commute_alias',None)
            identity=place.get('manual_name_id')
            place['statistics_key']='region:'+identity if identity else place['id']
            for role,record in aliases.items():
                label='家' if role=='home' else '公司'
                if identity==record['id'] or (place['name_source']=='commute' and place['label']==label):
                    place.update(label=record['body']['name'],commute_alias=label,statistics_key='region:'+record['id'])
        stats['commute_place_names']={role:record['body']['name'] for role,record in aliases.items()}
        stats['commute_place_regions']={role:record['id'] for role,record in aliases.items()}

        regions=[]
        for record in records:
            region=dict(id=record['id'],**record['body'])
            if region.get('shape')!='polygon':
                assigned=index.pick((region['latitude'],region['longitude']))
                if assigned and assigned['id']!=record['id'] and assigned['body'].get('shape')=='polygon':
                    region.update(display_name=assigned['body']['name'],inherited_region_id=assigned['id'])
            regions.append(region)
        return dict(stats,name_revision=saved['revision'],name_can_undo=saved['can_undo'],name_regions=regions)

    def preview(self,owner,vehicle,data,stats):
        saved=self.store.read(owner,vehicle,'place_names')
        if data.get('revision')!=saved['revision']:raise ValueError('地点名称已有更新，请重新读取。')
        old=next((r for r in saved['records'] if r['id']==data.get('region_id') and not r['deleted']),None)
        place=next((p for p in stats['places'] if p['id']==data.get('place_id')),None)
        if data.get('region_id') and old is None:raise ValueError('地点区域已变化，请重新读取。')
        if not old and data.get('place_id') and (not place or place['name_key']!=data.get('place_key')):
            raise ValueError('地点分组已变化，请重新读取后命名。')
        name=data.get('name');radius=data.get('radius_m',150)
        if not isinstance(name,str) or not 1<=len(name.strip())<=40 or any(ord(c)<32 for c in name):raise ValueError('地点名称需为 1–40 字，不能含换行或控制字符。')
        shape=data.get('shape','circle')
        if shape not in ('circle','polygon'):raise ValueError('地点区域形状无效。')
        if shape=='polygon':
            vertices=validate_polygon(data.get('vertices'))
            anchor=vertices[0]
            body=dict(name=name.strip(),latitude=anchor[0],longitude=anchor[1],shape=shape,vertices=vertices)
        else:
            if type(radius) is not int or not 25<=radius<=150:raise ValueError('命名范围应为 25–150 米的整数。')
            if not old and not place:raise ValueError('请选择参考地点或在地图绘制多边形区域。')
            source=(old['body'].get('point_circle') or old['body']) if old else place
            body=dict(name=name.strip(),latitude=source['latitude'],longitude=source['longitude'],radius_m=radius)
        if old:identity=old['id']
        elif place:identity=place['manual_name_id'] or place['name_key']
        else:identity='place_region_'+hashlib.sha256(json.dumps(body['vertices'],separators=(',',':')).encode()).hexdigest()
        if old is None:old=next((r for r in saved['records'] if r['id']==identity and not r['deleted']),None)
        if shape=='polygon':
            source=old['body'] if old else place
            if source and source.get('shape',source.get('name_shape'))!='polygon':
                body['point_circle']=dict(latitude=source['latitude'],longitude=source['longitude'],
                                          radius_m=source.get('radius_m',source.get('name_radius_m',150)))
            elif source and source.get('point_circle'):body['point_circle']=dict(source['point_circle'])
        affected={}
        samples = stats.get('_endpoints',[]) + stats.get('_inferred_endpoints',[])
        for sample in samples:
            centre=sample.get('place_point',sample['point'])
            point=centre if shape=='polygon' else sample['point']
            inside=contains(body,point)
            old_point=centre if old and old['body'].get('shape')=='polygon' else sample['point']
            if inside or old and contains(old['body'],old_point):
                row=affected.setdefault(sample['event_id'],dict(id=sample['event_id'],sides=[],within_range=False))
                row['sides'].append(sample['side']);row['within_range']|=inside
        conflicts=[dict(name=r['body']['name'],shape=r['body'].get('shape','circle'),radius_m=r['body'].get('radius_m'))
                   for r in saved['records'] if not r['deleted'] and r['id']!=identity and overlaps(body,r['body'])]
        evidence=dict(owner=owner,vehicle=vehicle,identity=identity,body=body,revision=saved['revision'],
                      samples=samples,records=saved['records'])
        token=hashlib.sha256(json.dumps(evidence,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
        return dict(preview_token=token,affected_count=len(affected),affected=list(affected.values()),conflicts=conflicts,
                    radius_m=radius,shape=shape,vertex_count=len(body.get('vertices',[])),name_revision=saved['revision']),identity,body

    def update(self,owner,vehicle,data,stats,guard=None):
        action=data.get('action')
        if action in ('place-name-preview','place-name-save'):
            preview,identity,body=self.preview(owner,vehicle,data,stats)
            if action=='place-name-preview':
                if guard:guard()
                return preview
            if data.get('preview_token')!=preview['preview_token']:raise ValueError('命名预览已变化，请重新预览后保存。')
            if body.get('shape')=='polygon' and any(c['shape']=='polygon' for c in preview['conflicts']):
                raise ValueError('地点区域存在重叠，请调整边界后重新预览。')
            saved=self.store.change(owner,vehicle,'place_names','save',identity,body,data.get('revision'),guard=guard)
            return dict(name_revision=saved['revision'],name_can_undo=saved['can_undo'])
        if action=='place-name-undo':
            saved=self.store.change(owner,vehicle,'place_names','undo',None,None,data.get('revision'),guard=guard)
        else:
            records=self.regions(owner,vehicle)
            region=next((r for r in records if r['id']==data.get('region_id')),None)
            place=next((p for p in stats['places'] if p['id']==data.get('place_id')),None)
            if data.get('region_id') and region is None:raise ValueError('地点区域已变化，请重新读取。')
            if not region and (not place or place['name_key']!=data.get('place_key')):
                raise ValueError('地点分组已变化，请重新读取后命名。')
            identity=region['id'] if region else place['manual_name_id'] or place['name_key']
            body=None
            if action=='place-name-clear' and (region or place['manual_name_id']):operation='delete'
            else:raise ValueError('地点名称操作无效。')
            saved=self.store.change(owner,vehicle,'place_names',operation,identity,body,data.get('revision'),guard=guard)
        return dict(name_revision=saved['revision'],name_can_undo=saved['can_undo'])


def current_location_name(location, regions, rule, addresses):
    """Estimate a nearby name from local evidence in the same coordinate system."""
    if not is_trusted_location(location) or location['coordinate_system'] != 'WGS84（社区解释）':
        return None
    point = (location['latitude'], location['longitude'])
    matches=RegionIndex(regions).matches(point)
    if len(matches)>1 and any(r['body'].get('shape')=='polygon' for r in matches):return None
    label=matches[0]['body']['name'] if matches else None
    if not label and not rule.get('deleted'):
        matches = [name for key, name in (('home', '家'), ('work', '公司'))
                   if rule.get(key) and _distance(point, (rule[key]['latitude'], rule[key]['longitude'])) <= rule[key]['radius_m']]
        if len(matches) == 1:
            label = matches[0]
    if not label:
        nearby = sorted((_distance(point, value['point']), value['label']) for value in addresses.values()
                        if named_place_name(value['label']) and _distance(point, value['point']) <= 150)
        label = nearby[0][1] if nearby else None
    return label if not label or label.endswith('附近') else label + '附近'

def interpret_place(owner, vehicle, place, identity, side, saved, aliases=()):
    if place is None:
        # A single-record user label is independent of GPS trust. Region
        # coordinates support grouping only; _position remains untouched.
        chosen=next((r['body'] for r in saved['records'] if not r['deleted'] and r['body'].get('record_id')==identity and r['body'].get('side')==side),None)
        target=next((r for r in saved.get('_regions',[]) if chosen and r['id']==chosen.get('target_key')),None)
        if chosen and chosen.get('label_only') is True and chosen.get('action')=='assign' and target:
            return dict(key=chosen.get('key') or target['id'],statistics_key='region:'+target['id'],label=target['body']['name'],source='manual',decision='confirmed',candidate='位置未知',issues=[],latitude=target['body']['latitude'],longitude=target['body']['longitude'],evidence='user_confirmation')
        return dict(key=None,label='位置未知',source='unknown',decision='unresolved',issues=['missing_position'])
    result=dict(key=anchor_key(place),label=place['label'] if place['name_source']!='reference' else '未命名地点',
                source=place['name_source'],decision='automatic',issues=[],
                latitude=place['latitude'],longitude=place['longitude'])
    # Keep coordinate keys for correction/history; aggregates use the shared region identity.
    statistics_key=place.get('statistics_key')
    result['statistics_key']=statistics_key if isinstance(statistics_key,str) and statistics_key.startswith('region:') else result['key']
    if result['source']=='reference':result['source']='unknown'
    candidate=result['label']
    result['candidate']=candidate
    if place.get('candidate_conflict'):result['issues'].append('candidate_conflict')
    regions=saved.get('_regions',[])
    nearby=[r for r in regions if contains(r['body'],(result['latitude'],result['longitude']))]
    if len(nearby)>1:result['issues'].append('adjacent_conflict')
    if '_decisions' not in saved:
        saved['_decisions']={};saved['_remembered']=[]
        for r in saved['records']:
            if r['deleted']:continue
            body=r['body'];saved['_decisions'].setdefault((body['record_id'],body['side']),body)
            if body.get('remember') and body.get('action')=='reject':saved['_remembered'].append(body)
    for body in saved['_remembered']:
        if (result['source']!='manual' and body.get('candidate')==candidate
                and _distance((result['latitude'],result['longitude']),(body['latitude'],body['longitude']))<=150):
            result.update(label='未命名地点',source='unknown',decision='rejected',key=body['key'])
    chosen=saved['_decisions'].get((identity,side))
    if chosen is None:
        # Read legacy fragment decisions without rewriting the personal store.
        inherited=[saved['_decisions'][(alias,side)] for alias in aliases if (alias,side) in saved['_decisions']]
        if inherited:
            signatures={(body['action'],body.get('name'),body.get('target_key'),body.get('candidate')) for body in inherited}
            if len(signatures)==1:chosen=inherited[0]
            else:result['issues'].append('candidate_conflict')
    if chosen:
        if chosen.get('label_only'):result['evidence']='user_confirmation'
        result['key']=chosen.get('target_key') or chosen.get('key') or result['key']
        if chosen['action']=='reject':
            if chosen['candidate']==candidate and result['source']!='manual':result.update(label='未命名地点',source='unknown',decision='rejected')
        else:
            target=next((r for r in regions if r['id']==chosen.get('target_key')),None)
            result.update(label=target['body']['name'] if target else chosen['name'],source='manual',decision='confirmed')
            if target:
                result['statistics_key']='region:'+target['id']
            elif chosen['action']=='assign' or chosen['name']!=candidate:
                result['statistics_key']=chosen['key']
    if result['source']=='manual' or result['decision'] in ('confirmed','rejected'):result['issues']=[]
    if result['source']=='unknown' and result['decision']!='rejected':result['issues'].append('missing_name')
    return result
