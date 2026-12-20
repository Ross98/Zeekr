"""Synthetic transition tests; no vehicle requests or real notifications."""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

BASE = 1704067200000


def sample(seconds, speed=0, engine='engine_off', ready=0, soc=80, km=100,
           current=0, voltage=0, code=0, charger=0, plug=0, dc_lid=2):
    return {'updateTime': BASE + seconds * 1000,
            'basicVehicleStatus': {'speed': speed, 'speedValidity': True, 'engineStatus': engine},
            'position': {'latitude': 111600000, 'longitude': 435600000,
                         'posCanBeTrusted': True, 'marsCoordinates': False},
            'additionalVehicleStatus': {
                **({'drivingBehaviourStatus': {'gearAutoStatus': 0}}
                   if dc_lid == 1 or charger in (2, 24) else {}),
                'maintenanceStatus': {'odometer': km},
                'electricVehicleStatus': {'ptReady': ready, 'chargeLevel': soc,
                    'chargeSts': code, 'chargerState': charger, 'statusOfChargerConnection': plug,
                    'chargeIAct': current, 'chargeUAct': voltage,
                    'chargeLidAcStatus': 2, 'chargeLidDcAcStatus': dc_lid}}}


class MonitorTests(unittest.TestCase):
    def test_active_requires_park_and_positive_power_on_one_channel(self):
        from zeekr_control.vehicle_state import decode
        from test_ac_charging import ac_sample
        generic = sample(0, code='charging', dc_lid=1, voltage=220, current=10)
        dc = sample(0, charger=24, dc_lid=1)
        dc['additionalVehicleStatus']['electricVehicleStatus'].update(
            dcChargeSts=12, dcChargePileUAct=400, dcChargePileIAct=100)
        for raw, amps, volts in ((generic, 'chargeIAct', 'chargeUAct'),
                                 (ac_sample(), 'chargeIAct', 'chargeUAct'),
                                 (dc, 'dcChargePileIAct', 'dcChargePileUAct')):
            extra = raw['additionalVehicleStatus']
            gear = extra['drivingBehaviourStatus']
            electric = extra['electricVehicleStatus']
            self.assertIs(decode(raw)['charging'], True)
            for group, key, values in ((gear, 'gearAutoStatus', (1, 2, 3, None)),
                                       (electric, amps, (0, -1, None)),
                                       (electric, volts, (0, None))):
                for value in values:
                    with self.subTest(key=key, value=value):
                        original = group[key]
                        group[key] = value
                        self.assertIsNone(decode(raw)['charging'])
                        group[key] = original

    def test_failed_index_upgrade_preserves_existing_monitor_state_and_schema(self):
        import sqlite3
        from zeekr_control.monitor import Monitor
        self.observe(0)
        state=self.monitor.status('test-vehicle')
        with self.monitor.tracks.connect() as db:
            db.execute('DROP INDEX monitor_delivery')
            db.execute('DROP INDEX monitor_vehicle_kind_created')
            db.execute('CREATE TABLE monitor_vehicle_kind_created(sentinel TEXT)')
        before=self.path.read_bytes()
        with self.assertRaises(sqlite3.OperationalError):Monitor(self.path)
        self.assertEqual(self.path.read_bytes(),before)
        self.assertEqual(self.monitor.status('test-vehicle'),state)

    def test_trip_report_can_use_frozen_rated_range_without_capacity(self):
        profile=dict(range_km=546,range_standard='CLTC')
        def ingest(seconds,**values):
            self.monitor.observe('test-vehicle',sample(seconds,**values),BASE+seconds*1000,profile=profile)
        ingest(0)
        ingest(60,speed=30,engine='engine_on',ready=1,km=101)
        ingest(120,km=110,soc=76)
        for seconds in range(180,721,60):ingest(seconds,km=110,soc=76)
        report=self.monitor.events()[0]['summary']['report_v2']
        self.assertAlmostEqual(report['metrics']['range_attainment_percent'],10/(546*.04)*100)
        self.assertIsNone(report['metrics']['estimated_kwh'])
        self.assertIsNone(report['metrics']['estimated_kwh_100km'])

    def test_trip_report_keeps_zero_pressure_raw_but_excludes_delta(self):
        def ingest(seconds,**values):
            raw=sample(seconds,**values)
            raw['additionalVehicleStatus']['maintenanceStatus']['tyreStatusDriver']=260 if seconds<=60 else 0
            self.monitor.observe('test-vehicle',raw,BASE+seconds*1000)
        ingest(0)
        ingest(60,speed=30,engine='engine_on',ready=1,km=101)
        ingest(120,km=110,soc=76)
        for seconds in range(180,721,60):ingest(seconds,km=110,soc=76)
        events=self.monitor.events()
        self.assertEqual(len(events),1)
        metrics=events[0]['summary']['report_v2']['metrics']
        self.assertEqual(metrics['distance_km'],10)
        self.assertIsNone(metrics['tyre_changes'][0]['pressure_delta'])
        self.assertEqual(events[0]['summary']['report_v2']['end']['tyres'][0]['pressure']['value'],0)
        json.dumps(events[0]['summary'],allow_nan=False)

    def test_restart_finishes_trip_with_legacy_missing_temperature_marked_valid(self):
        from zeekr_control.monitor import Monitor
        self.observe(0)
        self.observe(60,speed=30,engine='engine_on',ready=1,km=101)
        state=self.monitor.status('test-vehicle')
        state['trip']['report_start']['inside_temp']=dict(value=None,validity='valid',field_time=BASE+60000)
        with self.monitor.tracks.connect() as db:
            db.execute('UPDATE monitor_state SET payload=? WHERE vehicle=?',(json.dumps(state),'test-vehicle'))
        self.monitor=Monitor(self.path)
        for seconds in range(120,721,60):
            raw=sample(seconds,km=110,soc=76)
            raw['additionalVehicleStatus']['climateStatus']={
                'temperatureUpdateTime':BASE+seconds*1000,'interiorTemp':25,'exteriorTemp':18}
            self.monitor.observe('test-vehicle',raw,BASE+seconds*1000)
        events=self.monitor.events()
        self.assertEqual(len(events),1)
        self.assertEqual(events[0]['summary']['distance_km'],10)
        self.assertEqual(events[0]['summary']['soc_delta'],-4)
        self.assertIsNone(events[0]['summary']['report_v2']['metrics']['inside_temp_delta'])

    def test_missing_temperature_with_fresh_timestamp_does_not_block_trip_end(self):
        def ingest(seconds,**values):
            raw=sample(seconds,**values)
            raw['additionalVehicleStatus']['climateStatus']={'temperatureUpdateTime':BASE+seconds*1000}
            return self.monitor.observe('test-vehicle',raw,BASE+seconds*1000)
        ingest(0)
        ingest(60,speed=30,engine='engine_on',ready=1,km=101)
        ingest(120,km=110,soc=76)
        for seconds in range(180,721,60):ingest(seconds,km=110,soc=76)
        events=self.monitor.events()
        self.assertEqual(len(events),1)
        self.assertEqual(events[0]['summary']['distance_km'],10)
        self.assertEqual(events[0]['summary']['soc_delta'],-4)
        self.assertIsNone(events[0]['summary']['report_v2']['metrics']['inside_temp_delta'])

    def test_overflowed_optional_metric_does_not_poison_saved_driving_state(self):
        self.observe(0)
        raw=sample(60,speed=30,engine='engine_on',ready=1,km=101,soc=79)
        raw['additionalVehicleStatus']['maintenanceStatus']['tyreStatusDriver']='1e999999999'
        self.monitor.observe('test-vehicle',raw,BASE+60000)
        state=self.monitor.status('test-vehicle')
        self.assertEqual(state['last']['km'],101)
        self.assertEqual(state['last']['soc'],79)
        json.dumps(state,allow_nan=False)
        self.assertIsNone(state['trip']['report_start']['tyres'][0]['pressure']['value'])

    def test_invalid_coordinate_cannot_discard_trip_distance_and_energy(self):
        def ingest(seconds,**values):
            raw=sample(seconds,**values)
            raw['position']['latitude']='1e999999999'
            return self.monitor.observe('test-vehicle',raw,BASE+seconds*1000)
        ingest(0)
        ingest(60,speed=30,engine='engine_on',ready=1,km=101)
        ingest(120,km=110,soc=76)
        for seconds in range(180,721,60):ingest(seconds,km=110,soc=76)
        events=self.monitor.events()
        self.assertEqual(len(events),1)
        self.assertEqual(events[0]['kind'],'trip_end')
        self.assertEqual(events[0]['summary']['distance_km'],10)
        self.assertEqual(events[0]['summary']['soc_delta'],-4)
        self.assertFalse(events[0]['summary']['start_location']['valid'])
        self.assertFalse(events[0]['summary']['end_location']['valid'])
        with self.monitor.tracks.connect() as db:
            self.assertGreater(db.execute('SELECT COUNT(*) FROM observations').fetchone()[0],0)

    def setUp(self):
        self.assertIsNotNone(importlib.util.find_spec('zeekr_control.monitor'), '监控模块尚未实现')
        from zeekr_control.monitor import Monitor
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'private' / 'tracks.sqlite3'
        self.monitor = Monitor(self.path)

    def observe(self, seconds, **kwargs):
        return self.monitor.observe('test-vehicle', sample(seconds, **kwargs), BASE + seconds * 1000)

    def test_repeated_parked_cache_with_unknown_charge_finishes_trip(self):
        self.observe(0)
        self.observe(20, speed=30, engine='engine_on', ready=1, km=101)
        parked = sample(40, km=110, code=3)
        parked['additionalVehicleStatus']['drivingBehaviourStatus'] = {'gearAutoStatus': 0}
        parked['basicVehicleStatus']['speedValidity'] = False
        for seconds in range(40, 681, 20):
            self.monitor.observe('test-vehicle', parked, BASE + seconds * 1000)
        event, = self.monitor.events()
        self.assertEqual(event['kind'], 'trip_end')
        self.assertEqual(event['summary']['end_time'], BASE + 40000)

    def test_moving_in_drive_bounds_unknown_charge_end(self):
        active = sample(20, charger=15, dc_lid=1)
        active['additionalVehicleStatus']['electricVehicleStatus'].update(
            dcChargeSts=2, dcChargePileUAct=400, dcChargePileIAct=120)
        self.observe(0)
        self.monitor.observe('test-vehicle', active, BASE + 20000)
        driving = sample(60, speed=25, engine='engine_on', ready=1, km=101, code=3)
        driving['additionalVehicleStatus']['drivingBehaviourStatus'] = {'gearAutoStatus': 3}
        self.monitor.observe('test-vehicle', driving, BASE + 60000)
        self.monitor.observe('test-vehicle', driving, BASE + 80000)
        ends = [event['summary'] for event in self.monitor.events() if event['kind'] == 'charge_end']
        end, = ends
        self.assertEqual(end['end_evidence']['latest_end_time'], BASE + 60000)
        self.assertEqual(end['end_evidence']['soc_observed_at'], BASE + 20000)
        self.assertEqual(end['end_soc'], 80)
        self.assertEqual(end['report_v2']['end'], {'soc': 80})
        self.assertIsNone(end['duration_seconds'])
        self.assertIsNone(end['report_v2']['metrics']['duration_seconds'])
        self.assertIsNone(self.monitor.status('test-vehicle')['charge'])

    def test_zero_current_sample_preserves_charge_soc_before_departure(self):
        self.observe(0)
        def dc(seconds, soc, charger, dc_status, amps):
            raw = sample(seconds, soc=soc, code=3, charger=charger, dc_lid=1)
            raw['additionalVehicleStatus']['electricVehicleStatus'].update(
                dcChargeSts=dc_status, dcChargePileUAct=394.5, dcChargePileIAct=amps)
            self.monitor.observe('test-vehicle', raw, BASE + seconds * 1000)
        dc(20, 30, 24, 12, 210.6)
        dc(40, 73, 24, 12, 210.6)
        dc(63, 73, 0, 0, 0)
        driving = sample(80, soc=72, speed=12, engine='engine_on', ready=1, km=101, code=3)
        driving['additionalVehicleStatus']['drivingBehaviourStatus'] = {'gearAutoStatus': 3}
        self.monitor.observe('test-vehicle', driving, BASE + 80000)
        end, = [event['summary'] for event in self.monitor.events() if event['kind'] == 'charge_end']
        self.assertEqual((end['start_soc'], end['end_soc'], end['soc_delta']), (30, 73, 43))
        self.assertEqual(end['end_evidence']['soc_observed_at'], BASE + 63000)
        self.assertIsNone(end['duration_seconds'])

    def test_sampling_gap_marks_active_trip_partial_without_creating_or_deleting_events(self):
        self.observe(0)
        self.observe(20,speed=30,engine='engine_on',ready=1,km=101)
        self.assertFalse(self.monitor.status('test-vehicle')['trip']['partial'])
        self.monitor.mark_sampling_gap('test-vehicle')
        self.observe(80,speed=40,engine='engine_on',ready=1,km=103)
        state=self.monitor.status('test-vehicle')
        self.assertTrue(state['trip']['partial'],'even a short authenticated outage stays explicit')
        self.assertEqual(state['trip']['start']['km'],100)
        self.assertEqual(self.monitor.events(),[])
        self.observe(100,km=103)
        for seconds in range(160,701,60): self.observe(seconds,km=103)
        ended=self.monitor.events()[0]['summary']
        self.assertTrue(ended['partial'])
        self.assertIn('sampling_interrupted',ended['report_v2']['quality']['quality_reasons'])
        self.monitor.mark_sampling_gap('unknown-vehicle')
        self.assertIsNone(self.monitor.status('unknown-vehicle')['trip'])

    def test_trip_waits_ten_minutes_freezes_endpoint_and_survives_restart(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110, soc=76)
        self.assertEqual(self.monitor.events(), [])
        from zeekr_control.monitor import Monitor
        self.monitor = Monitor(self.path)
        for t in range(180, 720, 60):
            self.observe(t, km=110, soc=79)
        self.assertEqual(self.monitor.events(), [])
        self.observe(720, km=110, soc=79)
        events = self.monitor.events()
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]['kind'], 'trip_end')
        self.assertEqual(events[0]['summary']['distance_km'], 10)
        self.assertEqual(events[0]['summary']['soc_delta'], -4)
        self.assertEqual(events[0]['summary']['duration_seconds'], 120)
        self.assertIn('估算耗电：未知', events[0]['message'])
        self.observe(780, km=110)
        self.assertEqual(len(self.monitor.events()), 1)
        self.assertGreater(self.monitor.tracks.day('test-vehicle', '2024-01-01')['count'], 0)

    def test_unchanged_parked_cache_confirms_trip_after_ten_observed_minutes(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110, soc=76)
        parked = sample(120, km=110, soc=76)

        for observed in range(180, 720, 60):
            self.monitor.observe('test-vehicle', parked, BASE + observed * 1000)
        self.assertEqual(self.monitor.events(), [])
        self.monitor.observe('test-vehicle', parked, BASE + 720000)

        events = self.monitor.events()
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0]['kind'], 'trip_end')
        self.assertEqual(events[0]['summary']['end_time'], BASE + 120000)
        self.assertEqual(events[0]['summary']['distance_km'], 10)

    def test_charging_at_stop_splits_drive_to_charger_and_drive_home(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110, soc=76)
        self.observe(180, km=110, soc=76, current=10, voltage=350,
                     plug=1, code='charging', dc_lid=1, charger=7)
        trips = [e for e in self.monitor.events() if e['kind'] == 'trip_end']
        self.assertEqual(len(trips), 1)
        self.assertEqual(trips[0]['summary']['end_time'], BASE + 120000)
        self.assertEqual(trips[0]['summary']['soc_delta'], -4)
        self.observe(240, km=110, soc=90, code='stopped', dc_lid=1)
        self.observe(300, km=111, soc=89, speed=30, engine='engine_on', ready=1)
        self.observe(360, km=120, soc=86)
        for second in range(420, 1021, 60):
            self.observe(second, km=120, soc=86)
        trips = [e for e in self.monitor.events() if e['kind'] == 'trip_end']
        self.assertEqual(len(trips), 2)
        self.assertEqual(trips[1]['summary']['distance_km'], 10)

    def test_newer_stale_parking_cache_after_outage_confirms_frozen_trip(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110, soc=76)
        self.monitor.mark_sampling_gap('test-vehicle')
        before = self.monitor.status('test-vehicle')
        track_count = self.monitor.tracks.day('test-vehicle', '2024-01-01')['count']
        cached = sample(180, km=110, soc=75)
        for observed in range(2000, 2600, 60):
            self.assertEqual(self.monitor.observe('test-vehicle', cached, BASE + observed * 1000), 'stale')
            self.assertEqual(self.monitor.events(), [])
        from zeekr_control.monitor import Monitor
        self.monitor = Monitor(self.path)
        self.monitor.observe('test-vehicle', cached, BASE + 2600000)
        state = self.monitor.status('test-vehicle')
        self.assertIsNone(state['trip'])
        self.assertEqual(state['last'], before['last'])
        self.assertEqual(self.monitor.tracks.day('test-vehicle', '2024-01-01')['count'], track_count)
        data = self.monitor.events()[0]['summary']
        self.assertEqual(data['distance_km'], 10)
        self.assertEqual(data['end_time'], BASE + 120000)
        self.assertEqual(data['end_soc'], 76)
        self.assertTrue(data['partial'])
        self.assertIn('sampling_interrupted', data['report_v2']['quality']['quality_reasons'])
        self.monitor.observe('test-vehicle', cached, BASE + 2660000)
        self.assertEqual(len(self.monitor.events()), 1)

    def test_unsafe_stale_parking_caches_never_confirm_trip(self):
        from zeekr_control.monitor import Monitor
        for case in ('odometer', 'missing_odometer', 'moving', 'unknown_power', 'charging', 'future', 'regressed'):
            with self.subTest(case=case):
                self.monitor = Monitor(self.path.with_name(case + '.sqlite3'))
                self.observe(0)
                self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
                self.observe(120, km=110)
                self.monitor.mark_sampling_gap('test-vehicle')
                for observed in range(2000, 2661, 60):
                    raw = sample(180, km=110)
                    if case == 'odometer': raw['additionalVehicleStatus']['maintenanceStatus']['odometer'] = 111
                    if case == 'missing_odometer': raw['additionalVehicleStatus']['maintenanceStatus']['odometer'] = None
                    if case == 'moving': raw['basicVehicleStatus']['speed'] = 20
                    if case == 'unknown_power': raw['basicVehicleStatus']['engineStatus'] = 'unknown'
                    if case == 'charging': raw = sample(180, km=110, code='charging', current=10, voltage=350, plug=1, charger=7, dc_lid=1)
                    if case == 'future': raw['updateTime'] = BASE + (observed + 60) * 1000
                    if case == 'regressed': raw['updateTime'] = BASE + 60000
                    self.monitor.observe('test-vehicle', raw, BASE + observed * 1000)
                self.assertEqual(self.monitor.events(), [])
                self.assertIsNotNone(self.monitor.status('test-vehicle')['trip'])

    def test_parking_cache_timestamp_regression_cannot_advance_confirmation(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110)
        self.monitor.mark_sampling_gap('test-vehicle')
        self.monitor.observe('test-vehicle', sample(180, km=110), BASE + 2000000)
        for observed in range(2060, 2601, 60):
            self.monitor.observe('test-vehicle', sample(120, km=110), BASE + observed * 1000)
        self.assertEqual(self.monitor.events(), [])
        self.monitor.observe('test-vehicle', sample(180, km=110), BASE + 2660000)
        self.assertEqual(self.monitor.events(), [], 'a long gap must restart the confirmation window')

    def test_new_fresh_parking_samples_still_update_last_observation(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110)
        self.observe(180, km=110)
        self.assertEqual(self.monitor.status('test-vehicle')['last']['time'], BASE + 180000)

    def test_conflicting_stale_cache_restarts_parking_confirmation(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110)
        self.monitor.mark_sampling_gap('test-vehicle')
        for observed in (2000, 2060):
            self.monitor.observe('test-vehicle', sample(180, km=110), BASE + observed * 1000)
        self.monitor.observe('test-vehicle', sample(210, km=110, engine='unknown', ready=None), BASE + 2120000)
        for observed in range(2180, 2780, 60):
            self.monitor.observe('test-vehicle', sample(240, km=110), BASE + observed * 1000)
            self.assertEqual(self.monitor.events(), [])
        self.monitor.observe('test-vehicle', sample(240, km=110), BASE + 2780000)
        self.assertEqual(len(self.monitor.events()), 1)

    def test_same_timestamp_conflicting_cache_also_restarts_confirmation(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, km=110)
        cached = sample(120, km=110)
        for observed in (180, 240):
            self.monitor.observe('test-vehicle', cached, BASE + observed * 1000)
        conflict = sample(120, km=110, engine='unknown', ready=None)
        self.monitor.observe('test-vehicle', conflict, BASE + 300000)
        for observed in range(360, 960, 60):
            self.monitor.observe('test-vehicle', cached, BASE + observed * 1000)
            self.assertFalse(self.monitor.events())
        self.monitor.observe('test-vehicle', cached, BASE + 960000)
        self.assertEqual(len(self.monitor.events()), 1)

    def test_fresh_parking_after_known_gap_keeps_endpoint_and_restarts_timer(self):
        from zeekr_control.monitor import Monitor
        for resumed in (420,1200):
            with self.subTest(resumed=resumed):
                self.monitor=Monitor(self.path.with_name('fresh-gap-'+str(resumed)+'.sqlite3'))
                self.observe(0)
                self.observe(60,speed=30,engine='engine_on',ready=1,km=101)
                for second in (120,180,240,300):self.observe(second,km=110)
                self.monitor.mark_sampling_gap('test-vehicle')
                self.observe(resumed,km=110)
                trip=self.monitor.status('test-vehicle')['trip']
                self.assertEqual(trip['stop']['time'],BASE+120000)
                for second in range(resumed+60,resumed+600,60):
                    self.observe(second,km=110)
                    self.assertFalse(self.monitor.events())
                self.observe(resumed+600,km=110)
                self.assertEqual(self.monitor.events()[0]['summary']['end_time'],BASE+120000)

    def test_trip_start_alert_created_once_for_first_movement(self):
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        self.observe(120, speed=40, engine='engine_on', ready=1, km=102)
        alerts = [e for e in self.monitor.events(include_alerts=True) if e['kind'] == 'trip_start']
        self.assertEqual(len(alerts), 1)
        self.assertEqual(alerts[0]['summary']['start_time'], BASE + 60000)

    def test_moving_again_cancels_stop_timer(self):
        self.observe(0, speed=20, engine='engine_on', ready=1)
        self.observe(60)
        self.observe(120, speed=30, engine='engine_on', ready=1, km=102)
        for t in range(180, 721, 60):
            self.observe(t, km=102)
        self.assertEqual(self.monitor.events(), [])
        self.observe(780, km=102)
        self.assertEqual(len(self.monitor.events()), 1)

    def test_old_duplicate_future_and_missing_time_do_not_end_trip(self):
        self.observe(0, speed=20, engine='engine_on', ready=1)
        self.observe(60)
        self.monitor.observe('test-vehicle', sample(60), BASE + 900000)
        self.monitor.observe('test-vehicle', sample(30), BASE + 900000)
        self.monitor.observe('test-vehicle', sample(1000), BASE + 900000)
        raw = sample(900)
        del raw['updateTime']
        self.monitor.observe('test-vehicle', raw, BASE + 900000)
        self.assertEqual(self.monitor.events(), [])
        self.observe(900)
        self.assertEqual(self.monitor.events(), [])

    def test_unknown_power_interrupts_stop_confirmation(self):
        self.observe(0, speed=20, engine='engine_on', ready=1)
        self.observe(60)
        for t in range(120, 721, 60):
            self.observe(t, engine='unknown', ready=None)
        self.observe(780)
        self.assertEqual(self.monitor.events(), [])

    def test_charge_begin_stop_and_restart_do_not_duplicate(self):
        self.observe(0)
        self.observe(60, soc=50, current=16, voltage=220, code='charging', dc_lid=1, charger=99, plug=1)
        self.observe(120, soc=51, current=16, voltage=220, code='charging', dc_lid=1, charger=99, plug=1)
        from zeekr_control.monitor import Monitor
        self.monitor = Monitor(self.path)
        self.observe(180, soc=53)
        events = self.monitor.events()
        self.assertEqual([e['kind'] for e in events], ['charge_start', 'charge_end'])
        self.assertEqual(events[1]['summary']['soc_delta'], 3)
        self.assertEqual(events[1]['summary']['duration_seconds'], 120)
        self.observe(240, soc=53)
        self.assertEqual(len(self.monitor.events()), 2)

    def test_plug_only_zero_current_and_unknown_codes_are_not_transitions(self):
        self.observe(0)
        self.observe(60, plug=1, code=7, charger=7)
        self.assertEqual(self.monitor.events(), [])
        self.observe(120, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        self.observe(180, plug=1, code=7, charger=7)
        self.assertEqual([e['kind'] for e in self.monitor.events()], ['charge_start'])

    def test_first_observation_charging_marks_unknown_start(self):
        self.observe(0, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        self.assertTrue(self.monitor.events()[0]['summary']['partial'])
        self.assertIn('开始时间未知', self.monitor.events()[0]['message'])

    def test_invalid_speed_and_low_voltage_soc_do_not_create_trip(self):
        raw = sample(0, speed=60)
        raw['basicVehicleStatus']['speedValidity'] = 'false'
        raw['additionalVehicleStatus']['electricVehicleStatus']['chargeLevel'] = None
        raw['additionalVehicleStatus']['maintenanceStatus']['mainBatteryStatus'] = {'chargeLevel': 99}
        self.monitor.observe('test-vehicle', raw, BASE)
        self.assertIsNone(self.monitor.status('test-vehicle')['trip'])

    def test_delivery_success_is_not_repeated_and_failures_back_off(self):
        from zeekr_control.notifications import DeliveryError
        self.observe(0)
        self.observe(60, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        calls = []
        def failing(message):
            calls.append(message)
            raise DeliveryError('rejected', ambiguous=False)
        self.monitor.deliver(failing, BASE + 60000)
        self.monitor.deliver(failing, BASE + 61000)
        self.assertEqual(len(calls), 1)
        self.monitor.deliver(calls.append, BASE + 121000)
        self.monitor.deliver(calls.append, BASE + 180000)
        self.assertEqual(len(calls), 2)
        self.assertEqual(self.monitor.events()[0]['delivery'], 'sent')

    def test_uncertain_delivery_is_not_automatically_repeated(self):
        from zeekr_control.notifications import DeliveryError
        self.observe(0, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        def timeout(message):
            raise DeliveryError('unknown', ambiguous=True)
        self.monitor.deliver(timeout, BASE)
        self.monitor.deliver(lambda message: self.fail('重复发送'), BASE + 3600000)
        self.assertEqual(self.monitor.events()[0]['delivery'], 'uncertain')

    def test_two_vehicles_keep_independent_state(self):
        self.observe(0, speed=20, engine='engine_on', ready=1)
        self.monitor.observe('other', sample(60), BASE + 60000)
        self.assertIsNotNone(self.monitor.status('test-vehicle')['trip'])
        self.assertIsNone(self.monitor.status('other')['trip'])

    def test_current_and_voltage_alone_do_not_confirm_charging(self):
        self.observe(0)
        self.observe(60, current=10, voltage=350, code=99, charger=99, plug=1)
        self.assertEqual(self.monitor.events(), [])

    def test_verified_dc_combination_includes_open_lid(self):
        from zeekr_control.monitor import decode
        raw = sample(0, code=0, charger=24, plug=0)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidAcStatus=2, chargeLidDcAcStatus=1, dcChargeSts=12,
                        dcChargeIAct=-200, dcChargePileUAct=380, dcChargePileIAct=210)
        self.assertIs(decode(raw)['charging'], True)
        raw['basicVehicleStatus']['speed'] = 30
        self.assertIsNone(decode(raw)['charging'])
        raw['basicVehicleStatus']['speed'] = 0
        for lid in (2, None, 99):
            electric['chargeLidDcAcStatus'] = lid
            self.assertIsNone(decode(raw)['charging'])

    def test_observed_dc_15_2_combination_creates_one_partial_session(self):
        from zeekr_control.monitor import decode

        def dc(seconds, soc, amps):
            raw = sample(seconds, soc=soc, charger=15, dc_lid=1)
            raw['additionalVehicleStatus']['electricVehicleStatus'].update(
                chargeLidAcStatus=2, chargeSts=0, statusOfChargerConnection=0,
                dcChargeSts=2, dcChargePileUAct=400, dcChargePileIAct=amps)
            return raw

        self.observe(0, soc=27)
        active = dc(60, 27, 124)
        self.assertIs(decode(active)['charging'], True)
        self.assertEqual(decode(active)['charging_mode'], 'dc')
        self.monitor.observe('test-vehicle', active, BASE + 60000)
        self.monitor.observe('test-vehicle', dc(120, 34, 123), BASE + 120000)
        self.monitor.observe('test-vehicle', sample(1800, soc=53), BASE + 1800000)
        events = self.monitor.events()
        self.assertEqual([event['kind'] for event in events], ['charge_start', 'charge_end'])
        self.assertTrue(events[1]['summary']['partial'])
        self.monitor.observe('test-vehicle', sample(1860, soc=53), BASE + 1860000)
        self.assertEqual(len(self.monitor.events()), 2)

    def test_owner_confirmed_dc_code_three_starts_only_with_parked_power(self):
        from zeekr_control.monitor import decode

        self.observe(0, soc=64)
        active = sample(20, soc=64, code=3, charger=15, dc_lid=1)
        active['additionalVehicleStatus']['drivingBehaviourStatus'] = {'gearAutoStatus': 0}
        electric = active['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(dcChargeSts=2, dcChargePileUAct=385.7, dcChargePileIAct=204.5)
        self.assertEqual(decode(active)['charging_mode'], 'dc')
        self.monitor.observe('test-vehicle', active, BASE + 20000)
        self.monitor.observe('test-vehicle', active, BASE + 21000)
        event, = self.monitor.events()
        self.assertEqual((event['kind'], event['summary']['start_soc']), ('charge_start', 64))
        electric['dcChargePileIAct'] = 0
        self.assertIsNot(decode(active)['charging'], True)

    def test_code_four_requires_parked_mode_specific_power(self):
        from test_ac_charging import ac_sample
        from zeekr_control.vehicle_state import decode
        dc = sample(0, code='4', charger=15, dc_lid=1)
        dc['additionalVehicleStatus']['electricVehicleStatus'].update(
            dcChargeSts=2, dcChargePileUAct=380, dcChargePileIAct=125)
        for mode, raw, amps, volts, wrong_plug in (
            ('dc', dc, 'dcChargePileIAct', 'dcChargePileUAct', 1),
            ('ac', ac_sample(chargeSts=4), 'chargeIAct', 'chargeUAct', 0),
        ):
            with self.subTest(mode=mode):
                self.assertEqual(decode(raw)['charging_mode'], mode)
            extra = raw['additionalVehicleStatus']
            electric = extra['electricVehicleStatus']
            for group, key, value in (
                (electric, amps, 0), (electric, volts, None),
                (electric, 'statusOfChargerConnection', wrong_plug),
                (electric, 'chargerState', 0), (electric, 'ptReady', None),
                (extra['drivingBehaviourStatus'], 'gearAutoStatus', 3),
                (raw['basicVehicleStatus'], 'engineStatus', None),
            ):
                with self.subTest(mode=mode, key=key):
                    original = group[key]
                    group[key] = value
                    self.assertIsNone(decode(raw)['charging'])
                    group[key] = original

    def test_dc_15_2_requires_complete_evidence(self):
        from zeekr_control.monitor import decode
        raw = sample(0, charger=15, dc_lid=1)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidAcStatus=2, chargeSts=0,
                        statusOfChargerConnection=0, dcChargeSts=2,
                        dcChargePileUAct=400, dcChargePileIAct=124)
        for code in ('1', 4, 99, None, 0):
            with self.subTest(code=code):
                electric['chargeSts'] = code
                self.assertEqual(decode(raw)['charging_mode'], 'dc')
        for key, values in {
            'chargeLidDcAcStatus': (2, None),
            'chargeLidAcStatus': (1, None),
            'ptReady': (1, None),
            'chargeUAct': (220, None),
            'chargeIAct': (1, None),
            'chargerState': (24, None),
            'statusOfChargerConnection': (1, None),
            'dcChargeSts': (12, None),
            'dcChargePileUAct': (0, None),
            'dcChargePileIAct': (0, -1, None),
        }.items():
            original = electric.get(key)
            for value in values:
                with self.subTest(key=key, value=value):
                    electric[key] = value
                    self.assertIsNot(decode(raw)['charging'], True)
            electric[key] = original

    def test_lid_open_or_pile_voltage_alone_does_not_confirm_charging(self):
        from zeekr_control.monitor import decode
        raw = sample(0, charger=24)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidDcAcStatus=1, dcChargeSts=12, dcChargePileUAct=380)
        for current in (None, 0, -200):
            electric['dcChargePileIAct'] = current
            self.assertIsNone(decode(raw)['charging'])

    def test_generic_idle_cannot_override_conflicting_dc_evidence(self):
        from zeekr_control.monitor import decode
        raw = sample(0)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidDcAcStatus=1, dcChargeSts=12,
                        dcChargePileUAct=380, dcChargePileIAct=210)
        self.assertIsNone(decode(raw)['charging'])

    def test_explicit_charge_status_cannot_ignore_closed_or_unknown_lid(self):
        from zeekr_control.monitor import decode
        raw = sample(0, code='charging', plug=1)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidAcStatus=2, chargeLidDcAcStatus=2)
        self.assertIsNone(decode(raw)['charging'])
        electric['chargeLidAcStatus'] = 1  # An open AC lid alone is not active charging.
        self.assertIsNone(decode(raw)['charging'])

    def test_explicit_stop_with_open_lid_is_allowed_without_active_dc_evidence(self):
        from zeekr_control.monitor import decode
        self.assertIs(decode(sample(0, code='stopped', dc_lid=1))['charging'], False)

    def test_invalid_dc_fields_do_not_fall_back_to_generic_idle(self):
        from zeekr_control.monitor import decode
        raw = sample(0)
        raw['additionalVehicleStatus']['electricVehicleStatus']['dcChargePileIAct'] = 'invalid'
        self.assertIsNone(decode(raw)['charging'])

    def test_dc_session_does_not_end_on_transient_zero_current(self):
        raw = sample(0, charger=24)
        electric = raw['additionalVehicleStatus']['electricVehicleStatus']
        electric.update(chargeLidDcAcStatus=1, dcChargeSts=12,
                        dcChargePileUAct=380, dcChargePileIAct=210)
        self.monitor.observe('test-vehicle', raw, BASE)
        raw['updateTime'] = BASE + 60000
        electric['dcChargePileIAct'] = 0
        self.monitor.observe('test-vehicle', raw, BASE + 60000)
        self.assertEqual([e['kind'] for e in self.monitor.events()], ['charge_start'])
        raw['updateTime'] = BASE + 120000
        electric.update(chargerState=0, dcChargeSts=0, chargeLidDcAcStatus=2)
        self.monitor.observe('test-vehicle', raw, BASE + 120000)
        self.assertEqual([e['kind'] for e in self.monitor.events()], ['charge_start', 'charge_end'])

    def test_driving_overrides_conflicting_charging_telemetry(self):
        for signal in ({'speed': 30}, {'engine': 'engine_on'}, {'ready': 1}):
            with self.subTest(signal=signal):
                from zeekr_control.monitor import decode
                point = decode(sample(0, current=10, voltage=350, code='charging', dc_lid=1, **signal))
                self.assertIsNone(point['charging'])

    def test_charging_during_short_stop_splits_trip_energy(self):
        self.observe(0)
        self.observe(60, speed=20, engine='engine_on', ready=1)
        self.observe(120, soc=79)
        self.observe(180, soc=80, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        self.observe(240, soc=81, speed=20, engine='engine_on', ready=1)
        for t in range(300, 901, 60):
            self.observe(t, soc=80)
        trips = [e for e in self.monitor.events() if e['kind'] == 'trip_end']
        self.assertEqual(len(trips), 2)
        self.assertEqual(trips[0]['summary']['soc_delta'], -1)
        self.assertEqual(trips[1]['summary']['start_soc'], 81)

    def test_interrupted_sending_is_uncertain_after_restart(self):
        self.observe(0, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        with self.monitor.tracks.connect() as db:
            db.execute("UPDATE monitor_events SET delivery='sending'")
        from zeekr_control.monitor import Monitor
        self.monitor = Monitor(self.path)
        self.monitor.deliver(lambda message: self.fail('不应重发'), BASE + 60000)
        self.assertEqual(self.monitor.events()[0]['delivery'], 'uncertain')

    def test_v2_observations_deduplicate_and_report_is_private(self):
        self.observe(0)
        self.observe(60, speed=20, engine='engine_on', ready=1)
        self.observe(120)
        self.monitor.observe('test-vehicle', sample(120), BASE+180000)
        with self.monitor.tracks.connect() as db:
            count = db.execute('SELECT COUNT(*) FROM report_observations WHERE vehicle=?',('test-vehicle',)).fetchone()[0]
        self.assertEqual(count,3)

    def test_completed_event_has_one_bounded_metric_index_row(self):
        self.observe(0,current=10,voltage=220,plug=1,code='charging',dc_lid=1,charger=7)
        self.observe(60,soc=82)
        with self.monitor.tracks.connect() as db:
            rows=db.execute('SELECT metrics FROM report_metric_index').fetchall()
        self.assertEqual(len(rows),2)  # charge_start and charge_end each have one row
        self.assertIsInstance(json.loads(rows[-1][0]),dict)

    def test_frozen_v2_pending_reuses_exact_message_after_restart(self):
        self.observe(0, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        event=self.monitor.events()[0]
        event['summary']['addresses_resolved']=True
        with self.monitor.tracks.connect() as db:
            db.execute("UPDATE monitor_events SET message='FROZEN-BYTES', summary=?",(json.dumps(event['summary']),))
        from zeekr_control.monitor import Monitor
        self.monitor = Monitor(self.path)
        sent=[]; self.monitor.deliver(sent.append,BASE)
        self.assertEqual(sent,['FROZEN-BYTES'])

    def test_unknown_future_report_version_is_not_sent_as_v1(self):
        self.observe(0, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        event=self.monitor.events()[0]
        event['summary']['report_v2']['schema_version']=99
        with self.monitor.tracks.connect() as db:
            db.execute("UPDATE monitor_events SET summary=?",(json.dumps(event['summary']),))
        sent=[]; self.monitor.deliver(sent.append,BASE)
        self.assertEqual(sent,[])
        self.assertEqual(self.monitor.events()[0]['delivery'],'failed')

    def test_v1_active_state_upgrades_without_inventing_full_session(self):
        self.observe(0, speed=20, engine='engine_on', ready=1)
        state = self.monitor.status('test-vehicle')
        for key in ('report_start','report_end','samples','profile','parking'):
            state['trip'].pop(key,None)
        with self.monitor.tracks.connect() as db:
            db.execute('UPDATE monitor_state SET payload=? WHERE vehicle=?',(json.dumps(state),'test-vehicle'))
        for t in range(60,721,60): self.observe(t)
        report = self.monitor.events()[0]['summary']['report_v2']
        self.assertTrue(report['partial'])
        self.assertTrue(report['quality']['upgrade_mid_session'])

    def test_charging_after_final_stop_does_not_change_trip_energy(self):
        self.observe(0)
        self.observe(60, speed=20, engine='engine_on', ready=1)
        self.observe(120, soc=76)
        for t in range(180, 721, 60):
            self.observe(t, soc=80, current=10, voltage=220, plug=1, code='charging', dc_lid=1, charger=7)
        event = [e for e in self.monitor.events() if e['kind'] == 'trip_end'][0]
        self.assertEqual(event['summary']['soc_delta'], -4)


class EstimatedEnergyTests(unittest.TestCase):
    def test_charge_and_trip_estimates_are_labelled(self):
        from zeekr_control.monitor import message_for
        data = dict(start_time=BASE, end_time=BASE+60000, duration_seconds=60,
                    distance_km=9, start_soc=48, end_soc=90, soc_delta=42,
                    partial=False, battery_capacity_kwh=86)
        self.assertIn('估算充入：约36.1 kWh', message_for('charge_end', data, 'test'))
        data.update(start_soc=90, end_soc=88, soc_delta=-2)
        self.assertIn('估算耗电：约 1.7 kWh', message_for('trip_end', data, 'test'))
        for changes in ({'soc_delta': None}, {'battery_capacity_kwh': None},
                        {'soc_delta': 2}, {'start_soc': None}):
            invalid = dict(data, **changes)
            self.assertIn('估算耗电：未知', message_for('trip_end', invalid, 'test'))


if __name__ == '__main__':
    unittest.main()


class LocationNotificationTests(unittest.TestCase):
    setUp = MonitorTests.setUp
    observe = MonitorTests.observe

    def test_trip_addresses_use_frozen_endpoints_and_persist_for_retry(self):
        from zeekr_control.monitor import Monitor
        self.observe(0)
        self.observe(60, speed=30, engine='engine_on', ready=1, km=101)
        raw = sample(120, km=110)
        raw['position']['longitude'] = 432000000
        self.monitor.observe('test-vehicle', raw, BASE + 120000)
        self.monitor = Monitor(self.path)
        for t in range(180, 721, 60):
            self.observe(t, km=110)
        calls = []
        def resolve(location):
            calls.append(location['longitude'])
            return {121.0: '上海市测试起点', 120.0: '江苏省测试终点'}[location['longitude']]
        self.monitor.address_resolver = resolve
        from zeekr_control.notifications import DeliveryError
        def reject(message):
            raise DeliveryError('retry')
        self.monitor.deliver(reject, BASE + 720000)
        sent = []
        self.monitor.deliver(sent.append, BASE + 800000)
        self.assertEqual(calls, [121.0, 120.0])
        self.assertIn('出发地：上海市测试起点', sent[0])
        self.assertIn('到达地：江苏省测试终点', sent[0])
        self.assertNotIn('121.0', sent[0])

    def test_charge_uses_start_location_and_missing_location_does_not_block_send(self):
        self.observe(0)
        self.observe(60, code='charging', dc_lid=1, current=10, voltage=220)
        self.observe(120)
        self.monitor.address_resolver = lambda location: '上海市测试充电站' if location else None
        sent = []
        self.monitor.deliver(sent.append, BASE + 120000)
        self.assertEqual(len(sent), 2)
        self.assertTrue(all('充电地点：上海市测试充电站' in m for m in sent))
        from zeekr_control.monitor import message_for
        data = self.monitor.events()[1]['summary']
        data.pop('start_address', None)
        self.assertIn('充电地点：位置未知', message_for('charge_end', data, 'test'))
