import json
import sqlite3
import unittest

from tests import test_commute_tags as fixtures
from zeekr_control.parking_origin import parking_origin


class ParkingOriginTests(unittest.TestCase):
    setUp = fixtures.CommuteTagTests.setUp
    trip = fixtures.CommuteTagTests.trip

    def seed(self):
        self.current = self.start + 8*86400000
        self.trip('previous', self.start, (31.2,121.4), (31.21,121.41))
        self.trip('current', self.current, (31.21,121.41), (31.2,121.4))
        self.location = dict(valid=True, plottable=True, trusted=False,
                             coordinate_system='WGS84（社区解释）', latitude=31.21, longitude=121.41)
        with sqlite3.connect(self.db) as db:
            for identity, odo in [('previous',45856),('current',45856)]:
                raw=json.loads(db.execute('SELECT summary FROM monitor_events WHERE id=?',(identity,)).fetchone()[0])
                if identity=='previous':
                    raw['end_location']=dict(self.location,trusted=True)
                    raw['report_v2']=dict(end=dict(state_time=raw['end_time'],odometer=odo,off=True,speed=0))
                else:
                    raw['start_location']=self.location
                    raw['report_v2']=dict(start=dict(state_time=raw['start_time'],odometer=odo))
                    db.execute("UPDATE observations SET location=? WHERE cache_key='current-0'",(json.dumps(self.location),))
                db.execute('UPDATE monitor_events SET summary=? WHERE id=?',(json.dumps(raw),identity))
            t=self.current-34000
            db.execute('INSERT INTO observations(vehicle,cache_key,state_time,observed_time,gap_seconds,location) VALUES(?,?,?,?,?,?)',
                       ('car','parked',t,t+2000,30,json.dumps(self.location)))
        return dict(id='current',start_time=self.current,end_time=self.current+1200000,partial=False)

    def infer(self,event=None):
        with sqlite3.connect(self.db) as db:
            return parking_origin(db,'car',event or self.event)

    def edit(self,identity,change):
        with sqlite3.connect(self.db) as db:
            raw=json.loads(db.execute('SELECT summary FROM monitor_events WHERE id=?',(identity,)).fetchone()[0])
            change(raw)
            db.execute('UPDATE monitor_events SET summary=? WHERE id=?',(json.dumps(raw),identity))

    def test_parked_region_origin_is_label_only_and_requires_unique_agreement(self):
        from unittest.mock import patch
        from zeekr_control.trip_places import TripPlaces

        event = dict(self.seed(), kind='trip_end', distance_km=12)
        self.edit('previous', lambda raw: raw.update(end_location=self.location))
        region = dict(id='home', body=dict(name='小区', latitude=31.21, longitude=121.41, radius_m=100))
        parked = dict(point=(31.21,121.41), sample_time=self.current-600000)
        def query(regions):
            row = dict(event)
            stats = TripPlaces(self.db).query('car', [row], regions, include_samples=True)
            self.assertFalse(any(p['side']=='start' for p in stats['_endpoints']))
            return row
        with patch('zeekr_control.parking_destination.parking_destination', return_value=parked):
            row = query([region])
            self.assertIsNotNone(row['start_place'])
            self.assertEqual(row['start_place_evidence']['source'], 'same_region_parking')
            self.assertIsNone(query([region,dict(region,id='other')])['start_place'])
            with sqlite3.connect(self.db) as db:
                db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                           ('charge','car','charge_end',json.dumps(dict(end_time=self.current-10000)),self.current+30000))
            self.assertIsNone(query([region])['start_place'])
            with sqlite3.connect(self.db) as db:
                db.execute("DELETE FROM monitor_events WHERE id='charge'")
            parked['point'] = (31.22,121.41)
            self.assertIsNone(query([region])['start_place'])
            parked['point'] = (31.21,121.41)
            self.edit('current',lambda raw: raw['report_v2']['start'].update(odometer=45857))
            self.assertIsNone(query([region])['start_place'])

    def test_label_only_cannot_anchor_nearby_trusted_samples(self):
        from zeekr_control.trip_places import cluster_endpoints
        region = dict(id='home', body=dict(shape='polygon', name='小区', latitude=31.21,
                      longitude=121.41, vertices=[[31.21,121.41],[31.211,121.41],[31.21,121.411]]))
        rows = [dict(event_id='inferred',side='start',time=1,point=(31.2101,121.4101),
                     label_only=True,region_id='home'),
                dict(event_id='real',side='end',time=2,point=(31.2099,121.4101))]
        result = cluster_endpoints(rows,[region])
        self.assertNotEqual(result['assignments']['real']['end'],result['assignments']['inferred']['start'])
        self.assertEqual(result['point_centres'][('real','end')],rows[1]['point'])

    def test_preview_includes_inferred_sides_without_gps(self):
        from unittest.mock import Mock
        from zeekr_control.trip_place_names import TripPlaceNames
        store = Mock()
        store.read.return_value = dict(revision=1,records=[dict(id='home',deleted=False,
            body=dict(name='小区',latitude=31.21,longitude=121.41,radius_m=100))])
        stats = dict(places=[],_endpoints=[])
        names = TripPlaceNames(store)
        data = dict(region_id='home',revision=1,name='新名称')
        before = names.preview('owner','car',data,stats)[0]
        stats['_inferred_endpoints'] = [dict(event_id='trip',side=side,point=(31.21,121.41))
                                        for side in ('start','end')]
        after = names.preview('owner','car',data,stats)[0]
        self.assertEqual(after['affected_count'],1)
        self.assertEqual(after['affected'][0]['sides'],['start','end'])
        self.assertNotEqual(before['preview_token'],after['preview_token'])

    def test_short_trip_requires_one_saved_region_and_unbroken_parking_evidence(self):
        from zeekr_control.parking_origin import short_trip_region_origin
        from zeekr_control.place_regions import RegionIndex

        event = dict(self.seed(), kind='trip_end', distance_km=0)
        self.edit('current', lambda raw: raw.update(
            distance_km=0, end_location=self.location,
            report_v2=dict(start=dict(state_time=event['start_time'], odometer=45856),
                           end=dict(state_time=event['end_time'], odometer=45856))))
        region = dict(id='home', body=dict(name='已标注小区', latitude=31.21,
                                            longitude=121.41, radius_m=100))
        with sqlite3.connect(self.db) as db:
            evidence = short_trip_region_origin(db, 'car', event, RegionIndex([region]))
            self.assertEqual(evidence['source'], 'same_region_parking')
            self.assertEqual(evidence['region_id'], 'home')
            self.assertIsNone(short_trip_region_origin(db, 'car', event, RegionIndex([])))
            self.assertIsNone(short_trip_region_origin(db, 'car', dict(event, distance_km=1),
                                                       RegionIndex([region])))
        from unittest.mock import patch
        from zeekr_control.trip_places import TripPlaces
        sample = (event['start_time']+30000, (31.22,121.41))
        with patch('zeekr_control.trip_places.trip_endpoint_samples',return_value=(sample,sample)):
            TripPlaces(self.db).query('car',[event],[region])
            self.assertIsNone(event['start_place'])
            self.assertIsNone(event['end_place'])
        self.edit('current', lambda raw: raw['end_location'].update(latitude=31.22))
        with sqlite3.connect(self.db) as db:
            self.assertIsNone(short_trip_region_origin(db, 'car', event, RegionIndex([region])))

    def test_matching_parked_arrival_and_unchanged_odometer_infer_origin_readonly(self):
        self.event=self.seed();before=self.db.read_bytes()
        result=self.infer()
        self.assertEqual(result['point'],(31.21,121.41))
        self.assertEqual(result['source'],'parking_inferred')
        self.assertEqual(result['sample_time'],self.current-34000)
        self.assertEqual(result['previous_event_id'],'previous')
        self.assertEqual(result['sampling_gap_seconds'],34)
        self.assertEqual(self.db.read_bytes(),before)
        self.assertIsNone(self.infer(dict(self.event,partial=True)))
        with sqlite3.connect(self.db) as db:self.assertIsNone(parking_origin(db,'foreign',self.event))

    def test_trusted_arrival_reference_is_accepted_but_stale_reference_is_rejected(self):
        self.event=self.seed()
        def reference(raw):
            raw['end_location_reference']=dict(age_seconds=240,location=raw['end_location'])
            raw['end_location']=self.location
        self.edit('previous',reference)
        self.assertIsNotNone(self.infer())
        self.edit('previous',lambda raw:raw['end_location_reference'].update(age_seconds=301))
        self.assertIsNone(self.infer())

    def test_movement_missing_corrupt_or_conflicting_evidence_stays_unknown(self):
        self.event=self.seed()
        with sqlite3.connect(self.db) as db:
            original={i:raw for i,raw in db.execute('SELECT id,summary FROM monitor_events')}
        changes=[('current',lambda r:r['report_v2']['start'].update(odometer=45857)),
                 ('current',lambda r:r['report_v2']['start'].update(odometer=True)),
                 ('current',lambda r:r['report_v2']['start'].update(state_time=self.current+1)),
                 ('previous',lambda r:r['report_v2']['end'].update(off=False)),
                 ('previous',lambda r:r['report_v2']['end'].update(speed=1)),
                 ('previous',lambda r:r.update(partial=True)),
                 ('previous',lambda r:r['end_location'].update(trusted=False)),
                 ('previous',lambda r:r['end_location'].update(latitude=32)),
                 ('current',lambda r:r['start_location'].update(latitude=32)),
                 ('current',lambda r:r.update(report_v2={})),
                 ('previous',lambda r:r.update(end_time=self.current+1))]
        for identity,change in changes:
            with self.subTest(identity=identity,change=change):
                with sqlite3.connect(self.db) as db:
                    for i,raw in original.items():db.execute('UPDATE monitor_events SET summary=? WHERE id=?',(raw,i))
                self.edit(identity,change)
                self.assertIsNone(self.infer())

    def test_old_predeparture_point_or_late_observation_stays_unknown(self):
        self.event=self.seed()
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE observations SET state_time=? WHERE cache_key='parked'",(self.current-180001,))
        self.assertIsNone(self.infer())
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE observations SET state_time=?,observed_time=? WHERE cache_key='parked'",(self.current-34000,self.current+120000))
        self.assertIsNone(self.infer())

    def test_unfinished_intervening_trip_or_month_old_parking_is_rejected(self):
        self.event=self.seed()
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('intervening','car','trip_start','{}',self.current-86400000))
        self.assertIsNone(self.infer())
        with sqlite3.connect(self.db) as db:
            db.execute("DELETE FROM monitor_events WHERE id='intervening'")
        def make_old(raw):
            raw['end_time']=self.current-32*86400000
            raw['report_v2']['end']['state_time']=raw['end_time']
        self.edit('previous',make_old)
        self.assertIsNone(self.infer())

    def test_late_written_movement_inside_parking_blocks_origin(self):
        self.event = self.seed()
        stamp = self.current-60000
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('late-start','car','trip_start',json.dumps({'start_time':stamp}),self.current+90000))
        self.assertIsNone(self.infer())

    def test_old_movement_written_during_parking_does_not_block_origin(self):
        self.event = self.seed()
        expected = self.infer()
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('old-start','car','trip_start',json.dumps({'start_time':self.start-60000}),self.current-60000))
        self.assertEqual(self.infer(), expected)

    def test_invalid_latest_predeparture_sample_is_not_skipped(self):
        self.event=self.seed()
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO observations(vehicle,cache_key,state_time,observed_time,gap_seconds,location) VALUES(?,?,?,?,?,?)',
                       ('car','newest',self.current-1000,self.current-500,30,'invalid-json'))
        self.assertIsNone(self.infer())

    def test_previous_arrival_is_selected_by_vehicle_time_after_late_archival(self):
        self.event = self.seed()
        expected = self.infer()
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE monitor_events SET created=? WHERE id='previous'", (self.current+1000,))
        self.assertEqual(self.infer(), expected)

    def test_older_arrival_written_later_does_not_replace_latest_arrival(self):
        self.event = self.seed()
        with sqlite3.connect(self.db) as db:
            raw = json.loads(db.execute("SELECT summary FROM monitor_events WHERE id='previous'").fetchone()[0])
            raw['end_time'] -= 60000
            raw['report_v2']['end']['state_time'] = raw['end_time']
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('older','car','trip_end',json.dumps(raw),self.current-1000))
        self.assertEqual(self.infer()['previous_event_id'], 'previous')

    def test_newest_partial_arrival_cannot_be_skipped_after_late_archival(self):
        self.event = self.seed()
        with sqlite3.connect(self.db) as db:
            raw = json.loads(db.execute("SELECT summary FROM monitor_events WHERE id='previous'").fetchone()[0])
            raw['end_time'] -= 60000
            raw['report_v2']['end']['state_time'] = raw['end_time']
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('older','car','trip_end',json.dumps(raw),self.start))
            raw['end_time'] += 60000
            raw['report_v2']['end']['state_time'] = raw['end_time']
            raw['partial'] = True
            db.execute("UPDATE monitor_events SET summary=?,created=? WHERE id='previous'",
                       (json.dumps(raw),self.current+1000))
        self.assertIsNone(self.infer())

    def test_overlapping_trip_written_later_blocks_previous_arrival(self):
        self.event = self.seed()
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('overlap','car','trip_end',json.dumps(dict(start_time=self.current-60000,
                        end_time=self.current+60000,partial=False)),self.current+120000))
        self.assertIsNone(self.infer())

    def test_invalid_newest_arrival_is_not_skipped_for_older_support(self):
        self.event = self.seed()
        payloads = ['not-json', '[]', '{"end_time":true}', '['*1200+'0'+']'*1200,
                    json.dumps({'end_time': self.current-1000, 'padding':'x'*(2*1024*1024)})]
        for encoded in payloads:
            with self.subTest(encoded=encoded[:30]):
                with sqlite3.connect(self.db) as db:
                    db.execute('INSERT OR REPLACE INTO monitor_events VALUES(?,?,?,?,?)',
                               ('invalid-latest','car','trip_end',encoded,self.current-1000))
                self.assertIsNone(self.infer())

    def test_unrelated_future_arrival_and_current_write_time_do_not_replace_previous(self):
        self.event = self.seed()
        expected = self.infer()
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE monitor_events SET created=? WHERE id='current'", (self.current-2000,))
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('future','car','trip_end',json.dumps(dict(start_time=self.current+100000,
                        end_time=self.current+200000,partial=False)),self.current-1000))
        self.assertEqual(self.infer(), expected)

    def test_recycled_previous_arrival_is_a_stop_not_support_or_older_fallback(self):
        self.event = self.seed()
        expected = self.infer()
        with sqlite3.connect(self.db) as db:
            raw = json.loads(db.execute("SELECT summary FROM monitor_events WHERE id='previous'").fetchone()[0])
            raw['end_time'] -= 60000
            raw['report_v2']['end']['state_time'] = raw['end_time']
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)', ('older','car','trip_end',json.dumps(raw),self.start))
            db.execute('CREATE TABLE trip_record_trash(vehicle TEXT,event_id TEXT)')
            db.execute("INSERT INTO trip_record_trash VALUES('other','previous')")
        self.assertEqual(self.infer(), expected)
        with sqlite3.connect(self.db) as db:
            db.execute("INSERT INTO trip_record_trash VALUES('car','previous')")
        self.assertIsNone(self.infer())
        row = next(row for row in self.tags.query('owner','car','2026-10-06')['events'] if row['id']=='current')
        self.assertNotIn('start_place_evidence', row)
        with sqlite3.connect(self.db) as db:
            db.execute("DELETE FROM trip_record_trash WHERE vehicle='car'")
        self.assertEqual(self.infer(), expected)

    def test_query_marks_estimate_and_leaves_commute_trust_unchanged(self):
        self.event=self.seed()
        result=self.tags.query('owner','car','2026-10-06')
        row=next(r for r in result['events'] if r['id']=='current')
        self.assertIsNotNone(row['start_place'])
        self.assertEqual(row['start_place_evidence']['source'],'parking_inferred')
        self.assertEqual(row['start_place_evidence']['sampling_gap_seconds'],34)
        self.assertIsNone(self.tags.commute._endpoint('car',self.current,self.current+1200000,True))

    def test_trusted_trip_origin_takes_priority(self):
        self.event=self.seed()
        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE observations SET location=? WHERE cache_key='current-0'",(json.dumps(dict(self.location,trusted=True)),))
        result=self.tags.query('owner','car','2026-10-06')
        row=next(r for r in result['events'] if r['id']=='current')
        self.assertNotIn('start_place_evidence',row)


if __name__=='__main__':unittest.main()
