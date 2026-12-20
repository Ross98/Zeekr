import json
import unittest

from zeekr_control.report_telemetry import normalize


class ChargingDetailsTests(unittest.TestCase):
    def test_schedule_observations_keep_raw_charge_status(self):
        from zeekr_control.charging_details import snapshot_details
        from zeekr_control.web_model import fields_for
        for code in (0, 1, 3, 4, 99):
            raw = {'additionalVehicleStatus': {'electricVehicleStatus': {'chargeSts': str(code)}}}
            field = next(f for f in fields_for(raw) if f['key'] == 'chargeSts')
            row = next(r for r in snapshot_details(normalize(raw, 1000))['parameters']
                       if r['key'] == 'chargeSts')
            self.assertEqual(field['value'], str(code))
            self.assertEqual(row['value'], code)
            self.assertEqual(row['note'], field['reference']['note'])
            for phrase in ('1 → 3', '时段外', '时段内', '0 的含义未确认', '不能单独'):
                self.assertIn(phrase, row['note'])

    def test_dc_power_uses_high_voltage_and_pile_current(self):
        from zeekr_control.charging_details import snapshot_details
        from zeekr_control.web_model import build_model
        raw = {'additionalVehicleStatus': {
            'drivingBehaviourStatus': {'gearAutoStatus': 0},
            'electricVehicleStatus': {'chargeLidDcAcStatus': 1, 'chargerState': 24,
                'dcChargeSts': 12, 'dcChargePileUAct': 390, 'dcChargePileIAct': 200,
                'dcChargeIAct': -195, 'chargeUAct': 0, 'chargeIAct': 0}}}
        details = snapshot_details(normalize(raw, 1000))
        self.assertEqual(details['power_kw'], 78)
        self.assertEqual(details['power_source'], 'dc_pile_ui')
        voltage = 'dcChargePileUAct'
        rows = {row['key']: row for row in details['parameters']}
        self.assertEqual(rows[voltage]['label'], '高压系统电压')
        fields = {row['key']: row for row in build_model(raw)['fields']}
        self.assertEqual(fields[voltage]['name'], '高压系统电压')
        raw['additionalVehicleStatus']['electricVehicleStatus']['dcChargePileIAct'] = 0
        self.assertIsNone(normalize(raw, 1000)['power_kw'])

    def test_current_parameters_include_high_voltage_and_unknown_codes(self):
        from zeekr_control.charging_details import snapshot_details
        snapshot = normalize({'additionalVehicleStatus': {
            'chargeHvSts': 7, 'electricVehicleStatus': {
                'chargeUAct': 206.2, 'chargeIAct': 31.4,
                'chargeLidAcStatus': 1, 'bookChargeSts': 9,
                'timeToFullyCharged': 2047, 'secret': 'SECRET'}}}, 1000)
        rows = {row['key']: row for row in snapshot_details(snapshot)['parameters']}
        self.assertEqual(rows['chargeUAct']['value'], 206.2)
        self.assertEqual(rows['chargeHvSts']['value'], 7)
        self.assertEqual(rows['bookChargeSts']['value'], 9)
        self.assertIn('未确认', rows['bookChargeSts']['note'])
        self.assertIsNone(rows['timeToFullyCharged']['value'])
        self.assertNotIn('SECRET', json.dumps(snapshot))

    def test_history_projection_is_whitelisted_and_old_records_stay_missing(self):
        from zeekr_control.charging_details import history_details
        report = {'schema_version': 2, 'start': {'soc': 52, 'charging_mode': 'ac',
            'charging_parameters': {'chargeUAct': 206, 'bookChargeSts': {'secret': 'SECRET'}},
            'location': 'SECRET'}, 'end': {'soc': 90},
            'metrics': {'sampled_peak_kw': 6.5, 'average_power_kw': float('nan'),
                        'power_coverage': .8, 'address': 'SECRET'}, 'message': 'SECRET'}
        projected = history_details(report)
        self.assertEqual(projected['start']['mode'], 'ac')
        self.assertEqual(projected['metrics']['sampled_peak_kw'], 6.5)
        self.assertIsNone(projected['metrics']['average_power_kw'])
        self.assertNotIn('SECRET', json.dumps(projected))
        self.assertIsNone(history_details(None))
        self.assertIsNone(history_details({'schema_version': 99}))
        self.assertIsNone(history_details([]))
        self.assertIsNone(history_details({'schema_version': 2, 'start': [], 'end': {}}))

    def test_old_snapshot_uses_saved_metrics_not_current_vehicle(self):
        from zeekr_control.charging_details import snapshot_details
        rows = {r['key']: r for r in snapshot_details({
            'ac_voltage': {'value': 210, 'validity': 'valid'},
            'current': {'value': 0, 'validity': 'valid'}, 'ac_lid': 'closed'})['parameters']}
        self.assertEqual(rows['chargeUAct']['value'], 210)
        self.assertEqual(rows['dcChargePileIAct']['value'], 0)
        self.assertIsNone(rows['bookChargeSts']['value'])
        self.assertIsNone(rows['chargeLidAcStatus']['value'])
