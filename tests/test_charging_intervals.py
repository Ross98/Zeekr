import json
import unittest
import test_usage_reports as fixtures
from zeekr_control.tracks import day_bounds
from zeekr_control.usage_reports import period_window


class ChargingIntervalsTests(unittest.TestCase):
    setUp = fixtures.UsageReportsTests.setUp
    add = fixtures.UsageReportsTests.add

    def charge(self, identity, day, a, b, odometer, *, partial=False, capacity=86, **changes):
        start = day_bounds(day)[0]+8*3600000
        report = dict(start=dict(state_time=start, observed_at=start+1000, soc=a, odometer=odometer, charging=True),
                      end=dict(state_time=start+3600000, observed_at=start+3601000, soc=b, odometer=odometer, charging=False),
                      partial=partial, profile_snapshot=dict(battery_capacity_kwh=capacity), quality={})
        report.update(changes)
        self.add(identity,'charge_end',day=day,start_soc=a,end_soc=b,soc_delta=b-a,partial=partial,report_v2=report)

    def query(self, month='2026-09-01', books=None, now=None):
        from zeekr_control.charging_intervals import ChargingIntervals
        return ChargingIntervals(self.db).query('car',period_window('month',month),self.now if now is None else now,books or {})

    def pair(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',40,90,1200)

    def enable_wal(self):
        anchor = self.add_db()
        self.addCleanup(anchor.close)
        self.assertEqual(anchor.execute('PRAGMA journal_mode=WAL').fetchone()[0], 'wal')
        anchor.execute('UPDATE monitor_events SET created=created')
        anchor.commit()

    def test_query_keeps_one_snapshot_while_collector_adds_charge_and_samples(self):
        from unittest.mock import patch
        from zeekr_control.charging_intervals import ChargingIntervals
        self.pair()
        self.enable_wal()
        intervals = ChargingIntervals(self.db)
        window = period_window('month', '2026-09-01')
        expected = intervals.query('car', window, self.now, {})
        original = intervals._charges
        def read_then_collect(*args, **kwargs):
            result = original(*args, **kwargs)
            self.charge('middle', '2026-09-17', 30, 80, 1100)
            self.observation(day='2026-09-17', minutes=-15, charging=True)
            return result
        with patch.object(intervals, '_charges', side_effect=read_then_collect):
            actual = intervals.query('car', window, self.now, {})
        self.assertEqual(actual, expected)
        following = intervals.query('car', window, self.now, {})
        self.assertEqual(following['summary']['valid_count'], 2)
        self.assertEqual(len(following['records']), 3)

    def test_precharge_reference_uses_same_snapshot_as_charge_events(self):
        from unittest.mock import patch
        from zeekr_control.charging_intervals import ChargingIntervals
        self.charge('a', '2026-09-15', 30, 80, 1000)
        self.charge('b', '2026-09-20', 60, 90, 1300, partial=True)
        cutoff = self.observation(minutes=5, soc=40, odometer=1200)
        self.enable_wal()
        intervals = ChargingIntervals(self.db)
        original = intervals._charges
        def read_then_collect(*args, **kwargs):
            result = original(*args, **kwargs)
            self.observation(minutes=1, soc=35, odometer=1210)
            return result
        with patch.object(intervals, '_charges', side_effect=read_then_collect):
            result = intervals.query('car', period_window('month','2026-09-01'), self.now, {})
        self.assertEqual(result['records'][0]['end_time'], cutoff)
        self.assertEqual(result['records'][0]['end_soc'], 40)
        self.assertEqual(result['summary']['distance_km'], 200)
        self.assertEqual(self.query()['records'][0]['end_soc'], 35)

    def test_cancelled_query_closes_shared_read_transaction(self):
        import sqlite3
        from unittest.mock import patch
        from zeekr_control.analysis_cancel import AnalysisCancelled, cancellation_scope
        from zeekr_control.charging_intervals import ChargingIntervals
        self.pair()
        intervals = ChargingIntervals(self.db)
        original = intervals._charges
        connections = []
        cancelled = []
        def read_then_cancel(*args, **kwargs):
            result = original(*args, **kwargs)
            connection = kwargs['_connection']
            self.assertTrue(connection.in_transaction)
            connections.append(connection)
            cancelled.append(True)
            return result
        with cancellation_scope(lambda: bool(cancelled)):
            with patch.object(intervals, '_charges', side_effect=read_then_cancel):
                with self.assertRaises(AnalysisCancelled):
                    intervals.query('car', period_window('month','2026-09-01'), self.now, {})
        with self.assertRaises(sqlite3.ProgrammingError):
            connections[0].execute('SELECT 1')
        with self.add_db() as db:
            db.execute('BEGIN IMMEDIATE')

    def test_interval_uses_legacy_capacity_from_same_charge_if_snapshot_has_no_value(self):
        self.charge('a', '2026-09-15', 30, 80, 1000, profile_snapshot={})
        self.charge('b', '2026-09-20', 40, 90, 1200)
        interval = self.query()['records'][0]
        self.assertIsNone(interval['reason'])
        self.assertAlmostEqual(interval['estimated_kwh'], 34.4)
        with self.add_db() as db:
            db.execute("UPDATE monitor_events SET summary=json_set(summary, "
                       "'$.report_v2.profile_snapshot.battery_capacity_kwh', 100) WHERE id='a'")
        self.assertEqual(self.query()['records'][0]['reason'], 'capacity_changed')

    def test_charge_end_recovers_exact_departure_sample_without_mutating_summary(self):
        self.charge('a', '2026-09-15', 30, 73, 1000, end={'soc': 73})
        self.charge('b', '2026-09-20', 37, 90, 1126)
        end = self.observation(day='2026-09-15', minutes=-60, soc=73, odometer=1000,
                               charging=None, decoder='decoder')
        self.observation(day='2026-09-15', minutes=-59, soc=73, odometer=1000,
                         charging=None, decoder='decoder')
        self.observation(day='2026-09-15', minutes=-58, soc=73, odometer=1000,
                         charging=True, decoder='decoder')
        with self.add_db() as db:
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, "
                       "'$.off',json('false'),'$.speed',12) WHERE state_time=?", (end,))
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, "
                       "'$.off',json('true')) WHERE state_time=?", (end-60000,))
            before = db.execute("SELECT summary FROM monitor_events WHERE id='a'").fetchone()
        row = self.query()['records'][0]
        self.assertIsNone(row['reason'])
        self.assertEqual(row['start_boundary_source'], 'charge_end_departure_observation')
        self.assertEqual(row['start_time'], end)
        self.assertEqual(row['distance_km'], 126)
        self.assertAlmostEqual(row['estimated_kwh'], 30.96)
        with self.add_db() as db:
            self.assertEqual(db.execute("SELECT summary FROM monitor_events WHERE id='a'").fetchone(), before)
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, "
                       "'$.odometer',1001) WHERE state_time=?", (end-60000,))
        self.assertEqual(self.query()['records'][0]['reason'], 'missing_endpoint')

    def test_late_charge_uses_immediate_agreeing_parked_observation(self):
        start = day_bounds('2026-09-20')[0]+8*3600000
        self.charge('a', '2026-09-15', 30, 92, 1000)
        self.charge('b', '2026-09-20', 30, 73, 1240, partial=True,
                    start=dict(state_time=start, observed_at=start+1000, soc=30,
                               odometer=1240, charging=True, decoder_version='decoder'))
        cutoff = self.observation(minutes=1/3, soc=30, odometer=1240, charging=None, decoder='decoder')
        with self.add_db() as db:
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, "
                       "'$.off', json('true'))")
        row = self.query()['records'][0]
        self.assertIsNone(row['reason'])
        self.assertEqual(row['end_time'], cutoff)
        self.assertEqual(row['end_boundary_source'], 'precharge_parked_observation')
        self.assertEqual(row['distance_km'], 240)
        self.assertAlmostEqual(row['estimated_kwh'], 53.32)
        with self.add_db() as db:
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, '$.soc', 29)")
        self.assertEqual(self.query()['records'][0]['reason'], 'late_start')

    def test_short_closed_gap_is_counted_without_a_standalone_rate(self):
        start = day_bounds('2026-09-20')[0]+8*3600000
        self.charge('a', '2026-09-15', 30, 56, 1000)
        self.charge('b', '2026-09-20', 55, 73, 1003, partial=True,
                    start=dict(state_time=start, observed_at=start+1000, soc=55,
                               odometer=1003, charging=True, decoder_version='decoder'))
        self.observation(minutes=10, soc=56, odometer=1000, decoder='decoder')
        cutoff = self.observation(minutes=1/3, soc=55, odometer=1003, charging=None, decoder='decoder')
        with self.add_db() as db:
            db.execute("UPDATE report_observations SET normalized_payload=json_set(normalized_payload, "
                       "'$.off', json('true')) WHERE state_time=?", (cutoff,))
        data = self.query()
        row = data['records'][0]
        self.assertIsNone(row['reason'])
        self.assertTrue(row['aggregate_only'])
        self.assertIsNone(row['kwh_per_100km'])
        self.assertEqual(data['summary']['distance_km'], 3)
        self.assertEqual(data['summary']['estimated_kwh'], .86)

    def test_open_interval_is_provisional_and_replaced_when_the_next_charge_ends(self):
        a = day_bounds('2026-09-15')[0]+9*3600000
        self.charge('a', '2026-09-15', 30, 87, 1000)
        cutoff = self.observation(day='2026-09-15', minutes=-120, soc=81, odometer=1026,
                                  decoder='decoder')
        before = self.query(now=cutoff+2000)
        self.assertEqual(before['open_interval']['start_time'], a)
        self.assertEqual(before['open_interval']['end_time'], cutoff)
        self.assertEqual(before['open_interval']['distance_km'], 26)
        self.assertEqual(before['open_interval']['estimated_kwh'], 5.16)
        self.assertIsNone(before['summary']['distance_km'])
        self.charge('b', '2026-09-16', 80, 90, 1030)
        after = self.query(now=day_bounds('2026-09-17')[0])
        self.assertEqual(after['summary']['distance_km'], 30)
        self.assertEqual(after['open_interval']['status'], 'waiting')
        self.assertNotIn('estimated_kwh', after['open_interval'])

    def test_interval_uses_battery_and_odometer_endpoints_not_trip_samples(self):
        self.pair()
        self.add('flat',day='2026-09-17',distance_km=2,start_soc=70,end_soc=70,soc_delta=0)
        r=self.query();s=r['summary']
        self.assertEqual(s['valid_count'],1)
        self.assertEqual(s['distance_km'],200)
        self.assertAlmostEqual(s['estimated_kwh'],34.4)
        self.assertAlmostEqual(s['kwh_per_100km'],17.2)
        self.assertEqual(r['records'][-1]['reason'],'missing_previous')
        self.assertIsNone(s['cents_per_100km'])

    def test_weighted_month_uses_total_energy_over_total_distance(self):
        self.pair();self.charge('c','2026-09-25',80,90,1300)
        s=self.query()['summary']
        self.assertEqual(s['valid_count'],2)
        self.assertEqual(s['distance_km'],300)
        self.assertAlmostEqual(s['kwh_per_100km'],43/300*100)

    def test_cross_month_interval_uses_observed_boundary_on_each_side(self):
        self.charge('a','2026-08-31',30,80,1000)
        self.charge('b','2026-09-02',40,90,1200)
        self.observation(day='2026-08-31', minutes=-14*60, soc=61, odometer=1085, decoder='decoder')
        september_start=self.observation(day='2026-09-01', minutes=60, soc=60, odometer=1090, decoder='decoder')
        september=self.query()['records'][0]
        august=self.query('2026-08-01')['records'][0]
        self.assertTrue(september['cross_month'])
        self.assertEqual(september['start_time'],september_start)
        self.assertEqual(september['start_boundary_source'],'month_start_observation')
        self.assertEqual(september['distance_km'],110)
        self.assertAlmostEqual(september['estimated_kwh'],17.2)
        self.assertEqual(august['end_boundary_source'],'month_end_observation')
        self.assertEqual(august['distance_km'],85)
        self.assertAlmostEqual(august['estimated_kwh'],16.34)

    def test_cross_month_interval_without_in_month_sample_does_not_import_mileage(self):
        self.charge('a','2026-08-31',30,80,1000)
        self.charge('b','2026-09-02',40,90,1200)
        self.observation(day='2026-08-31', minutes=-14*60, soc=60, odometer=1090, decoder='decoder')
        september=self.query()
        self.assertEqual(september['records'][0]['reason'],'missing_month_boundary')
        self.assertIsNone(september['summary']['distance_km'])
        self.assertEqual(self.query('2026-08-01')['summary']['distance_km'],90)

    def test_missing_previous_is_not_zero_and_current_interval_waits(self):
        self.charge('a','2026-09-15',30,80,1000)
        r=self.query(now=day_bounds('2026-09-20')[0])
        self.assertIsNone(r['summary']['kwh_per_100km'])
        self.assertEqual(r['records'][0]['reason'],'missing_previous')
        self.assertEqual(r['open_interval']['start_time'],day_bounds('2026-09-15')[0]+9*3600000)
        self.assertIsNone(self.query()['open_interval'])

    def test_late_start_at_closing_charge_cannot_be_treated_as_precharge_soc(self):
        self.charge('a','2026-09-15',30,80,1000);self.charge('b','2026-09-20',40,90,1200,partial=True)
        r=self.query();self.assertEqual(r['records'][0]['reason'],'late_start')
        self.assertIsNone(r['summary']['kwh_per_100km'])

    def test_late_start_of_previous_charge_does_not_invalidate_its_confirmed_end(self):
        self.charge('a','2026-09-15',30,80,1000,partial=True);self.charge('b','2026-09-20',40,90,1200)
        self.assertEqual(self.query()['summary']['valid_count'],1)

    def test_small_soc_change_and_short_distance_are_insufficient(self):
        for endpoint,km,reason in [(80,1200,'soc_resolution'),(79,1200,'soc_resolution'),(40,1001,'short_distance'),(40,1000,'no_distance'),(40,900,'odometer_reset'),(85,1200,'soc_increase')]:
            with self.subTest(endpoint=endpoint,km=km):
                self.setUp();self.charge('a','2026-09-15',30,80,1000);self.charge('b','2026-09-20',endpoint,90,km)
                r=self.query();self.assertIsNone(r['summary']['kwh_per_100km']);self.assertEqual(r['records'][0]['reason'],reason)

    def test_missing_or_inconsistent_boundary_and_capacity_are_excluded(self):
        cases=[('capacity_changed',{'profile_snapshot':{'battery_capacity_kwh':100}}),
               ('missing_endpoint',{'start':{}}),('decoder_changed',{'quality':{'decoder_changed_mid_session':True}})]
        for reason,changes in cases:
            with self.subTest(reason=reason):
                self.setUp();self.charge('a','2026-09-15',30,80,1000);self.charge('b','2026-09-20',40,90,1200,**changes)
                self.assertEqual(self.query()['records'][0]['reason'],reason)

    def test_reference_price_uses_previous_charge_paired_meter_and_fee_and_allows_free(self):
        self.pair()
        for fee,expected in [(4000,1720),(0,0)]:
            r=self.query(books={'a':{'actual_cents':fee,'metered_kwh':40}})['summary']
            self.assertAlmostEqual(r['cents_per_100km'],expected)
            self.assertEqual(r['priced_count'],1)
        self.assertIsNone(self.query(books={'a':{'actual_cents':4000}})['summary']['cents_per_100km'])

    def test_unpriced_interval_does_not_dilute_priced_distance(self):
        self.pair();self.charge('c','2026-09-25',80,90,1300)
        s=self.query(books={'a':{'actual_cents':4000,'metered_kwh':40}})['summary']
        self.assertEqual(s['distance_km'],300);self.assertEqual(s['priced_distance_km'],200)
        self.assertAlmostEqual(s['cents_per_100km'],1720)

    def test_hidden_charge_is_a_barrier_and_other_vehicle_is_ignored(self):
        self.pair();self.charge('c','2026-09-25',40,90,1300)
        with self.add_db() as db:
            db.execute('CREATE TABLE charge_record_trash(vehicle TEXT,event_id TEXT)')
            db.execute("INSERT INTO charge_record_trash VALUES('car','b')")
        r=self.query();self.assertEqual(len(r['records']),2)
        self.assertEqual(r['records'][0]['reason'],'hidden_charge')
        self.assertIsNone(r['records'][0]['start_time'])
        self.assertIsNone(r['records'][0]['previous_id'])
        self.assertEqual(r['summary']['valid_count'],0)
        self.add('foreign','charge_end',vehicle='another')
        self.assertEqual(self.query()['summary']['interval_count'],2)

    def add_db(self):
        import sqlite3
        return sqlite3.connect(self.db)

    def test_future_and_malformed_charge_do_not_create_fake_interval(self):
        self.pair()
        with self.add_db() as db:
            db.execute("INSERT INTO monitor_events VALUES('broken','car','charge_end','not-json',1)")
        r=self.query();self.assertIsNone(r['summary']['kwh_per_100km'])
        self.assertEqual(r['quality']['undated_charge_count'],1)
        self.assertEqual(self.query('2026-12-01')['records'],[])
        self.assertNotIn('PRIVATE',json.dumps(r))

    def test_unclosed_charge_start_between_boundaries_blocks_estimation(self):
        self.pair()
        stamp=day_bounds('2026-09-17')[0]
        self.add('unclosed','charge_start',day='2026-09-17',start_time=stamp,end_time=stamp)
        r=self.query()
        self.assertEqual(r['records'][0]['reason'],'unclosed_charge')
        self.assertIsNone(r['summary']['kwh_per_100km'])

    def test_stale_boundary_is_not_a_valid_interval_endpoint(self):
        self.charge('a','2026-09-15',30,80,1000)
        start=day_bounds('2026-09-20')[0]+8*3600000
        self.charge('b','2026-09-20',40,90,1200,start=dict(state_time=start,observed_at=start+600000,soc=40,odometer=1200,charging=True))
        self.assertEqual(self.query()['records'][0]['reason'],'missing_endpoint')

    def test_overlapping_charge_sessions_do_not_form_usage_interval(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-15',40,90,1200)
        self.assertEqual(self.query()['records'][0]['reason'],'overlap')

    def test_impossible_odometer_jump_is_not_reported_as_tiny_consumption(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',40,90,1000000)
        self.assertEqual(self.query()['records'][0]['reason'],'odometer_jump')

    def observation(self, day='2026-09-20', minutes=1, soc=40, odometer=1200, *, vehicle='car', charging=False, age=1000, decoder=None):
        stamp=day_bounds(day)[0]+8*3600000-minutes*60000
        payload=dict(state_time=stamp,observed_at=stamp+age,soc=soc,odometer=odometer,charging=charging,decoder_version=decoder)
        with self.add_db() as db:
            db.execute('CREATE TABLE IF NOT EXISTS report_observations (vehicle TEXT,state_time INTEGER,observed_at INTEGER,normalized_payload TEXT,decoder_version TEXT)')
            db.execute('INSERT INTO report_observations VALUES (?,?,?,?,?)',(vehicle,stamp,stamp+age,json.dumps(payload),decoder))
        return stamp

    def test_late_charge_uses_last_noncharging_state_with_its_matching_odometer(self):
        self.charge('a','2026-09-15',30,80,1000)
        # First charging observation has already added energy and must not be used.
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        end=self.observation(soc=40,odometer=1200)
        r=self.query();row=r['records'][0]
        self.assertIsNone(row['reason'])
        self.assertEqual(row['end_time'],end)
        self.assertEqual(row['end_soc'],40)
        self.assertEqual(row['distance_km'],200)
        self.assertAlmostEqual(row['kwh_per_100km'],17.2)
        self.assertEqual(row['end_boundary_source'],'precharge_observation')
        self.assertEqual(row['reference_gap_seconds'],60)
        self.assertEqual(r['summary']['reference_count'],1)

    def test_latest_eligible_reference_wins_and_other_vehicle_is_ignored(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        self.observation(minutes=5,soc=45,odometer=1190)
        stamp=self.observation(minutes=2,soc=40,odometer=1200)
        self.observation(minutes=1,soc=10,odometer=1500,vehicle='other')
        row=self.query()['records'][0]
        self.assertIsNone(row['reason']);self.assertEqual(row['end_time'],stamp)
        self.assertEqual(row['end_soc'],40)

    def test_reference_is_an_observed_cutoff_and_does_not_fill_unobserved_gap(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        stamp=self.observation(minutes=114,soc=40,odometer=1200)
        row=self.query()['records'][0]
        self.assertIsNone(row['reason']);self.assertEqual(row['end_time'],stamp)
        self.assertEqual(row['reference_gap_seconds'],114*60)
        self.assertEqual(row['distance_km'],200)

    def test_stale_charging_or_post_start_observations_are_not_precharge_references(self):
        for changes in [dict(age=600000),dict(charging=True),dict(minutes=-1)]:
            with self.subTest(changes=changes):
                self.setUp();self.charge('a','2026-09-15',30,80,1000);self.charge('b','2026-09-20',60,90,1300,partial=True)
                self.observation(**changes)
                self.assertEqual(self.query()['records'][0]['reason'],'late_start')

    def test_saved_previous_trip_end_can_supply_reference_without_observation_table(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        stamp=day_bounds('2026-09-20')[0]+8*3600000-120000
        self.add('drive',day='2026-09-20',end_time=stamp,report_v2={'end':dict(state_time=stamp,observed_at=stamp+1000,soc=40,odometer=1200,charging=False)})
        row=self.query()['records'][0]
        self.assertIsNone(row['reason']);self.assertEqual(row['end_boundary_source'],'previous_trip_end')
        self.assertEqual(row['end_time'],stamp)

    def test_reference_does_not_hide_a_known_intermediate_charge(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        self.observation(minutes=2,soc=40,odometer=1200)
        self.observation(minutes=5,soc=35,odometer=1200,charging=True)
        self.assertEqual(self.query()['records'][0]['reason'],'unclosed_charge')

    def test_confirmed_endpoint_cannot_hide_intermediate_charging_observation(self):
        self.pair()
        self.observation(day='2026-09-17', charging=True)
        result = self.query()
        self.assertEqual(result['records'][0]['reason'], 'unclosed_charge')
        self.assertIsNone(result['summary']['kwh_per_100km'])

    def test_intermediate_charge_is_not_lost_after_256_newer_observations(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        self.observation(day='2026-09-17', charging=True)
        for minute in range(1, 258):
            self.observation(minutes=minute)
        self.assertEqual(self.query()['records'][0]['reason'], 'unclosed_charge')

    def test_charge_after_reference_cutoff_does_not_invalidate_measured_subinterval(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        cutoff = self.observation(minutes=5)
        self.observation(minutes=2, charging=True)
        row = self.query()['records'][0]
        self.assertIsNone(row['reason'])
        self.assertEqual(row['end_time'], cutoff)

    def test_intermediate_charge_barrier_ignores_untrusted_or_unrelated_samples(self):
        self.pair()
        self.observation(day='2026-09-17', charging=True, age=600000)
        self.observation(day='2026-09-17', charging=True, vehicle='other')
        self.observation(day='2026-09-14', charging=True)
        self.observation(day='2026-09-21', charging=True)
        stamp = self.observation(day='2026-09-18', charging=True)
        with self.add_db() as db:
            payload = dict(state_time=stamp+1, observed_at=stamp+1000, charging=True)
            db.execute('UPDATE report_observations SET normalized_payload=? WHERE state_time=?',
                       (json.dumps(payload), stamp))
            for offset, encoded in enumerate(['not-json', json.dumps({'padding': 'x'*(2*1024*1024), 'charging': True}),
                                             '['*1200+'0'+']'*1200]):
                db.execute('INSERT INTO report_observations VALUES(?,?,?,?,?)',
                           ('car', stamp+offset+1, stamp+1000, encoded, None))
        result = self.query()
        self.assertEqual(result['summary']['valid_count'], 1)
        self.assertAlmostEqual(result['summary']['kwh_per_100km'], 17.2)

    def test_intermediate_charge_scan_is_bounded_and_cancellable(self):
        from unittest.mock import patch
        from zeekr_control.analysis_cancel import AnalysisCancelled, cancellation_scope
        from zeekr_control.charging_intervals import ChargingIntervals
        lower = day_bounds('2026-09-15')[0]
        upper = day_bounds('2026-09-21')[0]
        for day in ('2026-09-17', '2026-09-18'):
            stamp = self.observation(day=day, charging=True)
            with self.add_db() as db:
                # Candidate evidence is malformed, so neither row can short-circuit.
                db.execute('UPDATE report_observations SET normalized_payload=? WHERE state_time=?',
                           (json.dumps(dict(charging=True, state_time=stamp+1, observed_at=stamp)), stamp))
        intervals = ChargingIntervals(self.db)
        with patch('zeekr_control.charging_intervals.MAX_SCAN', 1):
            with self.assertRaisesRegex(ValueError, '充电观测过多'):
                intervals._intermediate_charge('car', lower, upper)
        decoded = []
        original = json.loads
        def decode(encoded):
            result = original(encoded)
            decoded.append(True)
            return result
        with cancellation_scope(lambda: bool(decoded)):
            with patch('zeekr_control.charging_intervals.json.loads', side_effect=decode):
                with self.assertRaises(AnalysisCancelled):
                    intervals._intermediate_charge('car', lower, upper)
        self.assertEqual(len(decoded), 1)
        with self.add_db() as db:
            db.execute('BEGIN IMMEDIATE')

    def test_confirmed_charge_start_stays_preferred_over_older_reference(self):
        self.pair();self.observation(soc=30,odometer=1190)
        row=self.query()['records'][0]
        self.assertEqual(row['end_boundary_source'],'charge_start')
        self.assertEqual(row['end_soc'],40)
        self.assertIsNone(row['reference_gap_seconds'])
        self.assertEqual(self.query()['summary']['reference_count'],0)

    def test_reference_before_previous_charge_end_is_not_used(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        self.observation(day='2026-09-14',soc=40,odometer=1200)
        self.assertEqual(self.query()['records'][0]['reason'],'late_start')

    def test_reference_cannot_bypass_hidden_previous_charge(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True)
        self.observation(soc=40,odometer=1200)
        with self.add_db() as db:
            db.execute('CREATE TABLE charge_record_trash(vehicle TEXT,event_id TEXT)')
            db.execute("INSERT INTO charge_record_trash VALUES('car','a')")
        row=self.query()['records'][0]
        self.assertEqual(row['reason'],'hidden_charge')
        self.assertIsNone(row['start_time'])

    def start_evidence(self, day='2026-09-20', basis='bounded'):
        start=day_bounds(day)[0]+8*3600000
        return dict(version=1,basis=basis,first_state_time=start,detected_at=start+1000,
                    previous_state_time=start-60000,previous_observed_at=start-59000)

    def test_mid_session_gap_with_bounded_start_keeps_interval_endpoint(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',40,90,1200,partial=True,start_evidence=self.start_evidence())
        self.observation(soc=30,odometer=1190)
        row=self.query()['records'][0]
        self.assertIsNone(row['reason']);self.assertEqual(row['end_boundary_source'],'charge_start')
        self.assertEqual(row['end_soc'],40);self.assertEqual(row['distance_km'],200)
        self.assertAlmostEqual(row['kwh_per_100km'],17.2)
        self.assertIsNone(row['reference_gap_seconds'])

    def test_first_observation_evidence_cannot_promote_partial_charge_start(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',60,90,1300,partial=True,start_evidence=self.start_evidence(basis='first_observation'))
        self.assertEqual(self.query()['records'][0]['reason'],'late_start')
        self.observation(soc=40,odometer=1200)
        row=self.query()['records'][0]
        self.assertEqual(row['end_boundary_source'],'precharge_observation')
        self.assertEqual(row['end_soc'],40)

    def test_bounded_evidence_still_requires_valid_endpoint_and_matching_start_time(self):
        self.charge('a','2026-09-15',30,80,1000)
        self.charge('b','2026-09-20',40,90,1200,partial=True,start_evidence=self.start_evidence(),start={})
        self.assertEqual(self.query()['records'][0]['reason'],'missing_endpoint')
        evidence=self.start_evidence();evidence['first_state_time']-=60000
        self.charge('c','2026-09-25',40,90,1300,partial=True,start_evidence=evidence)
        self.assertEqual(self.query()['records'][0]['reason'],'late_start')

    def test_old_trip_reference_is_stable_after_256_out_of_window_new_trips(self):
        self.test_saved_previous_trip_end_can_supply_reference_without_observation_table()
        expected=self.query()
        for index in range(256):
            stamp=day_bounds('2026-10-01')[0]+index*60000
            self.add('new-trip-'+str(index),end_time=stamp,report_v2={'end':dict(state_time=stamp,observed_at=stamp+1000,soc=10,odometer=9999,charging=False)})
            with self.add_db() as db:db.execute('UPDATE monitor_events SET created=? WHERE id=?',(stamp,'new-trip-'+str(index)))
        self.assertEqual(self.query(),expected)

    def test_trip_reference_filter_ignores_malformed_hidden_and_foreign_events(self):
        self.test_saved_previous_trip_end_can_supply_reference_without_observation_table()
        expected=self.query()
        stamp=day_bounds('2026-09-20')[0]+8*3600000-60000
        for identity,vehicle,kind,end in [('foreign','other','trip_end',stamp),('hidden','car','trip_end',stamp),('wrong-kind','car','charge_start',stamp)]:
            self.add(identity,vehicle=vehicle,kind=kind,end_time=end,report_v2={'end':dict(state_time=end,observed_at=end+1000,soc=10,odometer=9999,charging=False)})
        with self.add_db() as db:
            db.execute('CREATE TABLE trip_record_trash(vehicle TEXT,event_id TEXT)');db.execute("INSERT INTO trip_record_trash VALUES('car','hidden')")
            db.execute("INSERT INTO monitor_events VALUES('bad','car','trip_end','not-json',9999999999999)")
        self.assertEqual(self.query(),expected)

    def test_bounded_partial_start_keeps_other_interval_quality_checks(self):
        for reason,changes in [('decoder_changed',{'quality':{'decoder_changed_mid_session':True}}),('capacity_changed',{'profile_snapshot':{'battery_capacity_kwh':100}})]:
            with self.subTest(reason=reason):
                self.setUp();self.charge('a','2026-09-15',30,80,1000)
                self.charge('b','2026-09-20',40,90,1200,partial=True,start_evidence=self.start_evidence(),**changes)
                self.assertEqual(self.query()['records'][0]['reason'],reason)

    def test_trip_reference_window_keeps_256_candidate_resource_limit(self):
        self.test_saved_previous_trip_end_can_supply_reference_without_observation_table()
        stamp=day_bounds('2026-09-20')[0]+8*3600000
        for index in range(256):
            self.add('invalid-in-window-'+str(index),end_time=stamp-index-1,report_v2={'end':{}})
        self.assertEqual(self.query()['records'][0]['reason'],'late_start')
