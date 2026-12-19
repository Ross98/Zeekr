import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from zeekr_control.personal_store import PersonalStore
from zeekr_control.tracks import day_bounds


class TripTagTests(unittest.TestCase):
    def setUp(self):
        from zeekr_control.trip_tags import TripTags
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name);self.db=self.root/'tracks.sqlite3'
        self.store=PersonalStore(self.root/'personal.sqlite3');self.tags=TripTags(self.store,self.db)
        self.start,_=day_bounds('2026-09-20')
        with sqlite3.connect(self.db) as db:
            db.execute('CREATE TABLE monitor_events(id TEXT PRIMARY KEY,vehicle TEXT,kind TEXT,summary TEXT,created INTEGER)')
            for identity,distance,delta,partial,vehicle,kind in [('a',40,-10,False,'car','trip_end'),
                    ('b',20,-5,False,'car','trip_end'),('partial',100,-20,True,'car','trip_end'),
                    ('short',2,-1,False,'car','trip_end'),('other',50,-10,False,'other','trip_end'),
                    ('charge',0,10,False,'car','charge_end')]:
                data=dict(start_time=self.start,end_time=self.start+3600000,duration_seconds=3600,
                          distance_km=distance,soc_delta=delta,start_soc=70,end_soc=70+delta,partial=partial,
                          battery_capacity_kwh=86,vin='PRIVATE',position={'secret':'PRIVATE'})
                db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',(identity,vehicle,kind,json.dumps(data),self.start))
        self.db.chmod(0o600)

    def save(self,event='a',tags=None,revision=0,**extra):
        return self.tags.update('owner','car',dict(action='save',event_id=event,tags=tags or ['通勤'],
                    note='测试备注',revision=revision,**extra))

    def query(self):return self.tags.query('owner','car','2026-09-20')

    def test_manual_completion_labels_are_owner_scoped_and_not_map_places(self):
        gap='a'*64; event_id='manual_'+gap
        summary=dict(start_time=self.start,end_time=self.start+3600000,duration_seconds=3600,
                     distance_km=26,partial=True,manual_completion=dict(source='mileage_gap',gap_id=gap))
        with sqlite3.connect(self.db) as db:
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',(event_id,'car','trip_end',json.dumps(summary),self.start))
        path=self.root/'mileage-gaps.sqlite3'
        with sqlite3.connect(path) as db:
            db.execute('CREATE TABLE mileage_gaps(id TEXT PRIMARY KEY,vehicle TEXT,left_time INTEGER,right_time INTEGER,odometer_before REAL,odometer_after REAL,distance_km REAL,soc_before REAL,soc_after REAL)')
            db.execute('CREATE TABLE gap_completions(gap_id TEXT,owner TEXT,event_id TEXT,revision INTEGER,body TEXT)')
            db.execute('INSERT INTO mileage_gaps VALUES(?,?,?,?,?,?,?,?,?)',(gap,'car',self.start,self.start+3600000,1,27,26,None,None))
            db.execute('INSERT INTO gap_completions VALUES(?,?,?,?,?)',(gap,'owner',event_id,1,json.dumps({'start_place':'家 <甲>','end_place':'公司'})))
        event=next(r for r in self.query()['events'] if r['id']==event_id)
        self.assertEqual(event['manual_place_labels'],{'start':'家 <甲>','end':'公司'})
        self.assertIsNone(event['start_place']);self.assertIsNone(event['end_place'])
        other=next(r for r in self.tags.query('other','car','2026-09-20')['events'] if r['id']==event_id)
        self.assertNotIn('manual_place_labels',other)

    def test_historical_charge_labels_require_matching_boundary_evidence(self):
        self.check_charge_labels(self.start, self.start + 3600000)

    def test_cross_month_trip_uses_preceding_charge_from_previous_month(self):
        midnight, _ = day_bounds('2026-09-01')
        self.check_charge_labels(midnight - 3600000, midnight + 3600000)

    def check_charge_labels(self, start, end):
        point = dict(valid=True, plottable=True, trusted=False, latitude=31.1,
                     longitude=118.1, coordinate_system='WGS84（社区解释）')

        def state(stamp, odometer):
            return dict(state_time=stamp, observed_at=stamp, off=True, odometer=odometer)

        with sqlite3.connect(self.db) as db:
            db.execute('DELETE FROM monitor_events')
            trip = dict(start_time=start, end_time=end, partial=False,
                        start_location=point, end_location=point,
                        report_v2=dict(start=state(start, 100), end=state(end, 126)))
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('trip', 'car', 'trip_end', json.dumps(trip), end))
            for identity, a, b, odometer, name in (
                    ('before', start-3600000, start-21000, 100, '出发充电地点'),
                    ('after', end+40000, end+3600000, 126, '到达充电地点')):
                charge = dict(start_time=a, end_time=b, partial=True,
                              start_location=point, end_location=point,
                              report_v2=dict(start=state(a, odometer), end=state(b, odometer)))
                db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                           (identity, 'car', 'charge_end', json.dumps(charge), b))
                saved = self.store.read('owner', 'car', 'charging_places')
                body = dict(scope='single', event_id=identity, name=name, point=None, radius_m=150)
                self.store.change('owner', 'car', 'charging_places', 'save', identity, body, saved['revision'])

        def places(owner='owner'):
            return self.tags.query(owner, 'car', '2026-09-20')['events'][0]['resolved_places']

        for side, name in [('start', '出发充电地点'), ('end', '到达充电地点')]:
            place = places()[side]
            self.assertEqual(place['label'], name)
            self.assertEqual(place['evidence'], 'adjacent_charge')
            self.assertNotIn('latitude', place)
            self.assertEqual(places('other')[side]['decision'], 'unresolved')

        with sqlite3.connect(self.db) as db:
            db.execute("UPDATE monitor_events SET summary=json_set(summary, "
                       "'$.report_v2.end.odometer', 99) WHERE id='before'")
            db.execute('INSERT INTO monitor_events VALUES(?,?,?,?,?)',
                       ('movement', 'car', 'trip_start', json.dumps(dict(start_time=end+1000)), end+1000))
        self.assertTrue(all(p['decision']=='unresolved' for p in places().values()))

    def test_readonly_projection_and_unknown_not_zero(self):
        result=self.query()
        self.assertEqual(len(result['events']),4)
        self.assertFalse(self.store.path.exists())
        self.assertNotIn('PRIVATE',json.dumps(result))
        self.assertEqual(result['groups'],[])

    def test_custom_tags_are_trimmed_deduplicated_and_persisted(self):
        self.save(tags=[' 通勤 ','接娃','通勤'])
        self.assertEqual(next(r['tags'] for r in self.query()['events'] if r['id']=='a'),['通勤','接娃'])
        from zeekr_control.trip_tags import TripTags
        reopened=TripTags(PersonalStore(self.store.path),self.db).query('owner','car','2026-09-20')
        self.assertEqual(reopened['revision'],1)

    def test_previous_month_tags_remain_available_to_reuse(self):
        self.save(tags=['通勤','接娃'])
        october=self.tags.query('owner','car','2026-10-01')
        self.assertEqual(october['events'],[])
        self.assertEqual(october['suggested_tags'],['接娃','通勤'])
        self.assertEqual(self.tags.query('other','car','2026-10-01')['suggested_tags'],[])

    def test_group_comparison_includes_partial_observed_metrics(self):
        self.save();self.save('b',revision=1);self.save('partial',revision=2)
        group=self.query()['groups'][0]
        self.assertEqual(group['count'],3);self.assertEqual(group['complete_count'],2)
        self.assertEqual(group['distance_km']['mean'],53.333333)
        self.assertEqual(group['distance_km']['median'],40)
        self.assertEqual(group['soc_consumed']['mean'],11.666667)
        self.assertAlmostEqual(group['efficiency']['value'],18.8125)
        self.assertEqual(group['efficiency']['samples'],3)

    def test_efficiency_uses_only_same_eligible_energy_distance_pairs(self):
        self.save();self.save('short',revision=1)
        group=self.query()['groups'][0]
        self.assertEqual(group['complete_count'],2)
        self.assertEqual(group['efficiency']['samples'],1)
        self.assertAlmostEqual(group['efficiency']['value'],21.5)

    def test_multi_tag_membership_is_explicit_and_not_additive(self):
        self.save(tags=['通勤','接娃'])
        self.assertEqual([g['tag'] for g in self.query()['groups']],['接娃','通勤'])
        self.assertEqual([g['count'] for g in self.query()['groups']],[1,1])
        self.assertEqual(len(self.query()['events']),4)

    def test_edit_delete_undo_and_clear_tags(self):
        result=self.save();self.save(tags=['高速'],revision=1,id=result['id'])
        self.assertEqual(self.query()['groups'][0]['tag'],'高速')
        self.tags.update('owner','car',dict(action='delete',id=result['id'],revision=2))
        self.assertEqual(self.query()['groups'],[])
        self.tags.update('owner','car',dict(action='undo',revision=3))
        self.assertEqual(self.query()['groups'][0]['tag'],'高速')
        self.tags.update('owner','car',dict(action='save',event_id='a',tags=[],note='',revision=4))
        self.assertEqual(self.query()['groups'],[])

    def test_validation_foreign_event_charge_and_stale_write(self):
        for event in ('other','charge','missing'):
            with self.assertRaises(ValueError):self.save(event)
        for tags in ('commute',[None],['x'*25],['a']*11):
            with self.assertRaises(ValueError):self.save(tags=tags)
        self.save()
        with self.assertRaises(ValueError):self.save(revision=0)
        with self.assertRaises(ValueError):self.save('b',revision=1,id='wrong-id')

    def test_owner_vehicle_and_month_scope(self):
        self.save()
        self.assertEqual(self.tags.query('other','car','2026-09-20')['groups'],[])
        self.assertEqual(self.tags.query('owner','other','2026-09-20')['groups'],[])
        self.assertEqual(self.tags.query('owner','car','2026-08-20')['events'],[])


if __name__=='__main__':unittest.main()
