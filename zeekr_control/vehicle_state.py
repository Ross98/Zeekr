"""Shared cached-vehicle interpretation for monitoring and dashboard display."""
import math
from .summary import SIDES, number, section


# Owner-selected mapping (2026-10-05); not a manufacturer-verified enum.
GEAR_CODES = {0: 'P', 1: 'R', 2: 'N', 3: 'D'}
GEAR_LABELS = {'P': '驻车', 'R': '倒车', 'N': '空挡', 'D': '前进'}


def numeric(value, minimum=0, maximum=1e9):
    result = number(value, minimum, maximum)
    if result is None:return None
    parsed=float(result)
    return parsed if math.isfinite(parsed) else None


def doors_locked(safety):
    return number(safety.get('centralLockingStatus')) == 2 and all(
        number(safety.get('doorLockStatus' + side)) == 1 for side in SIDES)


def decode(raw, active_codes=(), stopped_codes=()):
    basic = section(raw.get('basicVehicleStatus'))
    extra = section(raw.get('additionalVehicleStatus'))
    electric = section(extra.get('electricVehicleStatus'))
    maintenance = section(extra.get('maintenanceStatus'))
    gear = GEAR_CODES.get(number(section(extra.get('drivingBehaviourStatus')).get('gearAutoStatus')))
    valid_speed = basic.get('speedValidity') is True or basic.get('speedValidity') == 'true'
    speed = numeric(basic.get('speed'), 0, 400) if valid_speed else None
    engine = basic.get('engineStatus')
    ready = numeric(electric.get('ptReady'), 0, 1)
    off = True if engine == 'engine_off' and ready == 0 else (
        False if engine in ('engine_on', 'engine_running') or ready == 1 else None)
    code = str(electric.get('chargeSts', '')).strip().lower()
    idle = all(number(electric.get(k)) == 0 for k in ('chargeSts', 'chargerState', 'statusOfChargerConnection'))
    dc_lid_open = number(electric.get('chargeLidDcAcStatus')) == 1
    dc_status = number(electric.get('dcChargeSts'))
    system_voltage = numeric(electric.get('dcChargePileUAct'), 0, 1500)
    pile_current = numeric(electric.get('dcChargePileIAct'), -2000, 2000)
    dc_evidence = (dc_status is not None and dc_status != 0) or (pile_current is not None and pile_current != 0)
    dc_invalid = any(electric.get(k) is not None and value is None for k, value in (
        ('dcChargeSts', dc_status), ('dcChargePileUAct', system_voltage), ('dcChargePileIAct', pile_current)))
    ac_voltage = numeric(electric.get('chargeUAct'), 0, 1500)
    ac_current = numeric(electric.get('chargeIAct'), -2000, 2000)
    ac_invalid = any(electric.get(k) is not None and value is None for k, value in (
        ('chargeUAct', ac_voltage), ('chargeIAct', ac_current)))
    ac_evidence = ac_current is not None and ac_current != 0
    parked_activity_code = code in ('3', '4') and gear == 'P' and off is True
    dc_activity_code = (number(electric.get('chargeSts')) == 0
                        or (parked_activity_code and ac_current == 0 and ac_voltage == 0
                            and not ac_invalid and not dc_invalid))
    verified_dc_15_2 = (number(electric.get('chargeLidAcStatus')) == 2
                        and dc_activity_code
                        and number(electric.get('chargerState')) == 15
                        and number(electric.get('statusOfChargerConnection')) == 0
                        and dc_status == 2)
    verified_dc = (dc_lid_open
                   and ((number(electric.get('chargerState')) == 24 and dc_status == 12)
                        or verified_dc_15_2)
                   and system_voltage is not None and system_voltage > 0
                   and pile_current is not None and pile_current > 0)
    verified_dc_stopped = (dc_lid_open and number(electric.get('chargerState')) == 26
                           and dc_status == 10 and pile_current == 0 and not dc_invalid
                           and not (speed is not None and speed > 0) and off is not False)
    # Owner-confirmed AC activity; DC voltage can remain after earlier DC use.
    # These codes do not independently establish connection or stop semantics.
    ac_activity_code = (number(electric.get('chargeSts')) == 0
                        or parked_activity_code)
    verified_ac = (number(electric.get('chargeLidAcStatus')) == 1
                   and number(electric.get('chargeLidDcAcStatus')) == 2
                   and ac_activity_code
                   and number(electric.get('chargerState')) == 2
                   and number(electric.get('statusOfChargerConnection')) == 3
                   and dc_status == 0 and pile_current == 0
                   and ac_voltage is not None and ac_voltage > 0
                   and ac_current is not None and ac_current > 0
                   and not ac_invalid and not dc_invalid)
    # Owner-confirmed completed AC combination. Residual DC voltage is not
    # activity evidence when both measured currents and AC voltage are zero.
    soc = numeric(electric.get('chargeLevel'), 0, 100)
    connection = number(electric.get('statusOfChargerConnection'))
    ac_stop_codes = (
        number(electric.get('chargeSts')) == 0 and connection == 1
        or code == '3' and connection == 2 and soc == 100 and gear == 'P' and off is True
    )
    verified_ac_stopped = (number(electric.get('chargeLidAcStatus')) == 1
                           and number(electric.get('chargeLidDcAcStatus')) == 2
                           and ac_stop_codes
                           and number(electric.get('chargerState')) == 4
                           and dc_status == 0 and pile_current == 0
                           and ac_voltage == 0 and ac_current == 0
                           and not ac_invalid and not dc_invalid
                           and not (speed is not None and speed > 0) and off is not False)
    # Owner-confirmed parked observations. Residual DC voltage is allowed.
    parked_zero_current = (
        code in ('1', '3') and gear == 'P' and off is True and speed in (None, 0)
        and number(electric.get('chargerState')) == 0
        and number(electric.get('chargeLidDcAcStatus')) == 2
        and dc_status == 0 and pile_current == 0 and ac_current == 0 and ac_voltage == 0
        and not dc_invalid
    )
    ac_lid = number(electric.get('chargeLidAcStatus'))
    verified_parked_idle = (
        parked_zero_current and ac_lid == 2 and connection == 0
        and (code == '3' or doors_locked(section(extra.get('drivingSafetyStatus'))))
    )
    verified_ac_waiting = code == '3' and parked_zero_current and ac_lid == 1 and connection == 1
    verified_stopped = verified_dc_stopped or verified_ac_stopped
    charging = None
    # Owner-confirmed combinations take priority over generic zero codes.
    if verified_dc or verified_ac:
        charging = True
    elif verified_stopped or verified_parked_idle:
        charging = False
    elif not dc_evidence and not dc_invalid:
        if (dc_lid_open and code in set(active_codes) | {'charging', 'inprogress'}
                and ac_voltage is not None and ac_voltage > 0
                and ac_current is not None and ac_current > 0):
            charging = True
        elif (not ac_evidence and not ac_invalid
              and (idle or code in set(stopped_codes) | {'stopped', 'finished', 'complete', 'completed', 'notcharging'})):
            charging = False
    if charging is True and (gear != 'P' or (speed is not None and speed > 0) or off is False):
        charging = None  # Conflicting drive-ready evidence requires calibration.
    return {'time': numeric(raw.get('updateTime'), 1, 32503680000000),
            'speed': speed, 'off': off, 'charging': charging, 'gear': gear,
            'charging_phase': 'stopped' if verified_stopped else 'active' if charging is True else 'idle' if charging is False else 'ac_waiting' if verified_ac_waiting else 'unknown',
            'charging_mode': ('dc' if verified_dc else 'ac' if verified_ac else None)
                             if charging is True else None,
            'soc': soc,
            'km': numeric(maintenance.get('odometer')),
            'signals': {k: str(electric.get(k, '缺失'))[:40] for k in
                        ('chargeSts', 'chargerState', 'statusOfChargerConnection', 'ptReady',
                         'chargeLidAcStatus', 'chargeLidDcAcStatus', 'dcChargeSts',
                         'dcChargePileUAct', 'dcChargePileIAct', 'chargeUAct', 'chargeIAct')}}
