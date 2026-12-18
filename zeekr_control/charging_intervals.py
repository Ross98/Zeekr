"""Read-only battery-side consumption between consecutive saved charges."""
import json
from bisect import bisect_right
from contextlib import contextmanager

from .analysis_cancel import check_cancelled
from .movement_barriers import trip_movement_between
from .trip_visibility import visible_clause
from .usage_events import UsageEvents, MAX_SUMMARY_BYTES, MAX_SCAN, MAX_EVENTS, number, project, total
from .usage_reports import DAY, date_label

MIN_DISTANCE_KM = 10
MIN_SOC_DROP = 3


def _object(value):
    return value if isinstance(value, dict) else {}


def _boundary(event, side):
    point = _object(event['report'].get(side))
    stamp = event['start_time'] if side == 'start' else event['end_time']
    state = number(point.get('state_time'), 1, 32503680000000)
    observed = number(point.get('observed_at'), 1, 32503680000000)
    soc = number(point.get('soc'), 0, 100)
    expected_soc = event['start_soc'] if side == 'start' else event['end_soc']
    odometer = number(point.get('odometer'), 0, 10000000)
    if (stamp is None or state != stamp or observed is None or not -30000 <= observed-state <= 180000
            or soc is None or soc != expected_soc or odometer is None
            or point.get('charging') is not (side == 'start')):
        return None
    return dict(soc=soc, odometer=odometer, decoder=point.get('decoder_version'), time=state, source='charge_'+side)


class ChargingIntervals:
    def __init__(self, database):
        self.events = UsageEvents(database)

    @contextmanager
    def _connect(self, connection=None):
        check_cancelled()
        if connection is not None:
            yield connection
        else:
            with self.events.connect() as db:
                yield db

    def _charges(self, vehicle, lower, upper, *, _connection=None):
        events, invalid, scanned, starts = [], 0, 0, []
        with self._connect(_connection) as db:
            if db is None:
                return events, invalid, starts
            # Include hidden charges as barriers: deletion must never bridge an actual recharge.
            cursor = db.execute('SELECT id,kind,CASE WHEN length(CAST(summary AS BLOB))<=? THEN summary END,'
                                'length(CAST(summary AS BLOB)),('+visible_clause(db)+') '
                                "FROM monitor_events WHERE vehicle=? AND kind IN ('charge_end','charge_start') ORDER BY created,id",
                                (MAX_SUMMARY_BYTES, vehicle))
            while True:
                check_cancelled()
                batch = cursor.fetchmany(8)
                if not batch:break
                for identity, kind, encoded, size, visible in batch:
                    scanned += 1
                    if scanned > MAX_SCAN:raise ValueError('充电历史过大，需先建立归期索引。')
                    try:raw = json.loads(encoded) if isinstance(encoded,str) and size <= MAX_SUMMARY_BYTES else None
                    except (ValueError,TypeError,RecursionError):raw = None
                    if kind == 'charge_start':
                        stamp=number(raw.get('start_time'),1,32503680000000) if isinstance(raw,dict) else None
                        if stamp is None:invalid += 1
                        elif lower<=stamp<upper:
                            starts.append(stamp)
                            if len(starts)+len(events)>MAX_EVENTS:raise ValueError('区间内充电记录过多。')
                        continue
                    event = project(identity, 'charge_end', raw)
                    if event is None:
                        invalid += 1
                        continue
                    if lower <= event['end_time'] < upper:
                        report=_object(raw.get('report_v2'));quality=_object(report.get('quality'))
                        if 'battery_capacity_kwh' not in _object(report.get('profile_snapshot')):
                            event['battery_capacity_kwh'] = number(raw.get('battery_capacity_kwh'), .001, 1000)
                        clean={'quality':{k:quality.get(k) is True for k in ('decoder_changed_mid_session','upgrade_mid_session')}}
                        for side in ('start','end'):
                            point=_object(report.get(side));version=point.get('decoder_version')
                            clean[side]={k:point.get(k) if type(point.get(k)) in (int,float,bool) else None
                                         for k in ('state_time','observed_at','soc','odometer','charging')}
                            clean[side]['decoder_version']=version if isinstance(version,str) and len(version)<=128 else None
                        event.update(report=clean, visible=bool(visible))
                        events.append(event)
                        if len(events)+len(starts)>MAX_EVENTS:raise ValueError('区间内充电记录过多。')
        events.sort(key=lambda e:(e['end_time'],e['id']))
        return events, invalid, sorted(starts)

    def _precharge(self, vehicle, lower, upper, *, _connection=None):
        """Last observed noncharging state; its time is the cutoff, never extrapolated."""
        def point(raw, stamp, source):
            raw=_object(raw)
            soc=number(raw.get('soc'),0,100);odometer=number(raw.get('odometer'),0,10000000)
            state=number(raw.get('state_time'),1,32503680000000);observed=number(raw.get('observed_at'),1,32503680000000)
            if (state!=stamp or observed is None or not -30000<=observed-state<=180000
                    or soc is None or odometer is None or raw.get('charging') is not False):return None
            decoder=raw.get('decoder_version')
            return dict(soc=soc,odometer=odometer,time=state,source=source,
                        decoder=decoder if isinstance(decoder,str) and len(decoder)<=128 else None)
        candidate=None
        with self._connect(_connection) as db:
            if db is None:return None
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='report_observations'").fetchone():
                rows=db.execute('SELECT state_time,CASE WHEN length(CAST(normalized_payload AS BLOB))<=? THEN normalized_payload END '
                                'FROM report_observations WHERE vehicle=? AND state_time>? AND state_time<? '
                                'ORDER BY state_time DESC LIMIT 256',(MAX_SUMMARY_BYTES,vehicle,lower,upper))
                for stamp,encoded in rows:
                    check_cancelled()
                    try:raw=json.loads(encoded) if isinstance(encoded,str) else None
                    except (ValueError,TypeError,RecursionError):continue
                    if not isinstance(raw,dict):continue
                    found=point(raw,stamp,'precharge_observation')
                    if candidate is None and found is not None:candidate=found
            if candidate is None:
                # Older databases can retain trip-end telemetry after sample pruning.
                rows=db.execute('SELECT summary FROM monitor_events '
                                "WHERE vehicle=? AND kind='trip_end' AND "+visible_clause(db)+
                                ' AND CASE WHEN length(CAST(summary AS BLOB))<=? THEN '
                                "CASE WHEN json_valid(summary) THEN json_type(summary,'$.end_time') IN ('integer','real') "
                                "AND json_extract(summary,'$.end_time')>? AND json_extract(summary,'$.end_time')<? "
                                'ELSE 0 END ELSE 0 END '
                                "ORDER BY json_extract(summary,'$.end_time') DESC,id DESC LIMIT 256",
                                (vehicle,MAX_SUMMARY_BYTES,lower,upper))
                for encoded, in rows:
                    check_cancelled()
                    try:raw=json.loads(encoded) if isinstance(encoded,str) else None
                    except (ValueError,TypeError,RecursionError):continue
                    if not isinstance(raw,dict):continue
                    stamp=number(raw.get('end_time'),1,32503680000000)
                    if stamp is None or not lower<stamp<upper:continue
                    report=_object(raw.get('report_v2'))
                    found=point(report.get('end',raw.get('report_end')),stamp,'previous_trip_end')
                    if found is not None and (candidate is None or found['time']>candidate['time']):candidate=found
        return candidate

    def _parked_before_charge(self, vehicle, lower, event, *, _connection=None):
        """Use the immediate parked observation if the first charging state agrees."""
        first = _boundary(event, 'start')
        if first is None or not first['decoder']:
            return None
        start = first['time']
        with self._connect(_connection) as db:
            if db is None or not db.execute(
                    "SELECT 1 FROM sqlite_master WHERE name='report_observations'").fetchone():
                return None
            rows = db.execute(
                'SELECT state_time,observed_at,CASE WHEN length(CAST(normalized_payload AS BLOB))<=? '
                'THEN normalized_payload END FROM report_observations WHERE vehicle=? '
                'AND state_time>? AND state_time<? AND state_time>=? ORDER BY state_time DESC LIMIT 2',
                (MAX_SUMMARY_BYTES, vehicle, lower, start, start-30000)).fetchall()
            if not rows or len(rows) > 1 and rows[0][0] == rows[1][0]:
                return None
            stamp, observed, encoded = rows[0]
            try:
                point = _object(json.loads(encoded))
            except (ValueError, TypeError, RecursionError):
                return None
            speed = point.get('speed')
            if (point.get('state_time') != stamp or point.get('observed_at') != observed
                    or number(observed, 1, 32503680000000) is None
                    or not stamp <= observed < start or observed-stamp > 180000
                    or point.get('off') is not True or point.get('charging') is not None
                    or (speed is not None and number(speed) != 0)
                    or number(point.get('soc'), 0, 100) != first['soc']
                    or number(point.get('odometer'), 0, 10000000) != first['odometer']
                    or point.get('decoder_version') != first['decoder']
                    or trip_movement_between(db, vehicle, stamp, start)):
                return None
        return dict(first, time=stamp, source='precharge_parked_observation')

    def _intermediate_charge(self, vehicle, lower, upper, *, _connection=None):
        """Charging samples are barriers even when no completed charge was saved."""
        with self._connect(_connection) as db:
            if db is None or not db.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name='report_observations'").fetchone():
                return False
            # Filter to charging evidence, not the latest 256 arbitrary samples.
            # Bounds are the actual measured endpoints, excluding any later gap.
            rows = db.execute(
                'SELECT state_time,normalized_payload FROM report_observations '
                'WHERE vehicle=? AND state_time>? AND state_time<? AND '
                'CASE WHEN length(CAST(normalized_payload AS BLOB))<=? THEN '
                "CASE WHEN json_valid(normalized_payload) THEN json_type(normalized_payload,'$.charging')='true' "
                'ELSE 0 END ELSE 0 END LIMIT ?',
                (vehicle, lower, upper, MAX_SUMMARY_BYTES, MAX_SCAN+1))
            for index, (stamp, encoded) in enumerate(rows):
                check_cancelled()
                if index >= MAX_SCAN:
                    raise ValueError('区间内充电观测过多。')
                try:
                    raw = json.loads(encoded)
                except (ValueError, TypeError, RecursionError):
                    continue
                state = number(raw.get('state_time'), 1, 32503680000000)
                observed = number(raw.get('observed_at'), 1, 32503680000000)
                if (raw.get('charging') is True and state is not None and state == stamp and observed is not None
                        and -30000 <= observed-state <= 180000):
                    return True
        return False

    def _charge_end_observation(self, vehicle, event, *, _connection=None):
        """Recover a missing end snapshot from same-session charging and departure observations."""
        end = event['end_time']
        saved = event['report']['end']
        if saved.get('state_time') is not None or event['start_time'] is None:
            return None
        expected_soc = event['end_soc']
        if expected_soc is None or saved.get('charging') is True:
            return None
        with self._connect(_connection) as db:
            if db is None or not db.execute(
                    "SELECT 1 FROM sqlite_master WHERE name='report_observations'").fetchone():
                return None
            rows = db.execute(
                'SELECT state_time,observed_at,CASE WHEN length(CAST(normalized_payload AS BLOB))<=? '
                'THEN normalized_payload END FROM report_observations WHERE vehicle=? AND state_time BETWEEN ? AND ? '
                'ORDER BY state_time DESC LIMIT 65',
                (MAX_SUMMARY_BYTES, vehicle, max(event['start_time'], end-180000), end)).fetchall()
        if not rows or rows[0][0] != end or len(rows) > 64:
            return None
        odometer = decoder = None
        parked = False
        for stamp, observed, encoded in rows:
            check_cancelled()
            try:
                point = _object(json.loads(encoded))
            except (ValueError, TypeError, RecursionError):
                return None
            if (point.get('state_time') != stamp or point.get('observed_at') != observed
                    or number(observed, 1, 32503680000000) is None
                    or not -30000 <= observed-stamp <= 180000
                    or point.get('soc') != expected_soc):
                return None
            mileage = number(point.get('odometer'), 0, 10000000)
            version = point.get('decoder_version')
            if stamp == end:
                speed = number(point.get('speed'), 0, 400)
                if (mileage is None or not isinstance(version, str) or not 1 <= len(version) <= 128
                        or point.get('off') is not False or not speed or point.get('charging') is True):
                    return None
                if any(saved.get(key) is not None and saved[key] != value for key, value in
                       (('soc', expected_soc), ('odometer', mileage), ('decoder_version', version))):
                    return None
                odometer, decoder = mileage, version
            elif mileage != odometer or version != decoder:
                return None
            elif point.get('charging') is True:
                if not parked:
                    return None
                return dict(soc=expected_soc, odometer=odometer, decoder=decoder, time=end,
                            source='charge_end_departure_observation')
            elif point.get('off') is True:
                parked = True
        return None

    def _boundary_observation(self, vehicle, lower, upper, *, opening, _connection=None):
        """Read the first or last usable observation within the caller’s bounds."""
        if lower > upper:
            return None
        with self._connect(_connection) as db:
            if db is None or not db.execute(
                    "SELECT 1 FROM sqlite_master WHERE name='report_observations'").fetchone():
                return None
            order = 'ASC' if opening else 'DESC'
            rows = db.execute(
                'SELECT state_time,observed_at,CASE WHEN length(CAST(normalized_payload AS BLOB))<=? '
                'THEN normalized_payload END FROM report_observations WHERE vehicle=? '
                'AND state_time BETWEEN ? AND ? ORDER BY state_time ' + order + ' LIMIT 256',
                (MAX_SUMMARY_BYTES, vehicle, lower, upper))
            for stamp, observed, encoded in rows:
                check_cancelled()
                try:
                    point = _object(json.loads(encoded))
                except (ValueError, TypeError, RecursionError):
                    continue
                soc = number(point.get('soc'), 0, 100)
                odometer = number(point.get('odometer'), 0, 10000000)
                decoder = point.get('decoder_version')
                if (soc is not None and odometer is not None and isinstance(decoder, str) and 1 <= len(decoder) <= 128
                        and number(observed, 1, 32503680000000) is not None and -30000 <= observed-stamp <= 180000
                        and point.get('state_time') == stamp and point.get('observed_at') == observed
                        and point.get('charging') in (None, False)):
                    return dict(time=stamp,soc=soc,odometer=odometer,decoder=decoder,
                                source='month_start_observation' if opening else 'month_end_observation')
        return None

    def _interval(self, previous, current, books, invalid, starts, vehicle, *, window=None, _connection=None):
        row = dict(id=current['id'], previous_id=previous['id'] if previous and previous['visible'] else None,
                   start_time=previous['end_time'] if previous and previous['visible'] else None, end_time=current['start_time'],
                   closed_time=current['end_time'], cross_month=False, start_soc=None, end_soc=None, start_boundary_source=None,
                   charge_observed_time=current['start_time'],end_boundary_source=None,reference_gap_seconds=None,
                   soc_drop=None, distance_km=None, estimated_kwh=None, kwh_per_100km=None,
                   reference_cents_per_kwh=None, estimated_cents=None, aggregate_only=False, reason=None)
        def reject(reason):
            row['reason']=reason
            return row
        if previous is None:return reject('missing_previous')
        if not previous['visible']:return reject('hidden_charge')
        if invalid:return reject('undated_charge')
        if current['start_time'] is None or previous['end_time']>=current['start_time']:return reject('overlap')
        next_start=bisect_right(starts,previous['end_time'])
        if next_start<len(starts) and starts[next_start]<current['start_time']:return reject('unclosed_charge')
        quality = [_object(e['report'].get('quality')) for e in (previous,current)]
        if any(q.get('decoder_changed_mid_session') or q.get('upgrade_mid_session') for q in quality):
            return reject('decoder_changed')
        left=(_boundary(previous,'end') or self._charge_end_observation(
            vehicle,previous,_connection=_connection))
        evidence=current['start_evidence']
        missing_start=current['partial'] and not (evidence['basis']=='bounded' and evidence['first_state_time']==current['start_time'])
        right=None if missing_start else _boundary(current,'start')
        if left is None:return reject('missing_endpoint')
        recovered_distance = False
        if right is None:
            right=self._precharge(vehicle,previous['end_time'],current['start_time'],_connection=_connection)
            if missing_start:
                parked=self._parked_before_charge(vehicle,previous['end_time'],current,_connection=_connection)
                if parked and (right is None or (
                        parked['time']>right['time'] and parked['odometer']>=right['odometer']
                        and parked['soc']<=right['soc']
                        and (not right['decoder'] or parked['decoder']==right['decoder']))):
                    recovered_distance=bool(right and parked['odometer']>right['odometer'])
                    right=parked
            if right is None:return reject('late_start' if missing_start else 'missing_endpoint')
        if self._intermediate_charge(vehicle, previous['end_time'], right['time'], _connection=_connection):
            return reject('unclosed_charge')
        row['cross_month']=date_label(left['time'])[:7]!=date_label(right['time'])[:7]
        if window is not None:
            start, end = window['start'], window['end']
            if right['time']<=start or left['time']>=end:
                return None
            original_left, original_right = left, right
            if left['time']<start:
                left=self._boundary_observation(vehicle,start,min(start+DAY-1,right['time']-1),
                                          opening=True,_connection=_connection)
            if right['time']>end:
                right=self._boundary_observation(vehicle,max(end-DAY,original_left['time']+1),end,
                                           opening=False,_connection=_connection)
            if left is None or right is None or left['time']>=right['time']:
                return reject('missing_month_boundary')
            for endpoint, original in ((left,original_left),(right,original_right)):
                if endpoint is original:
                    continue
                if any(p['decoder'] and p['decoder']!=endpoint['decoder']
                       for p in (original_left,original_right)):
                    return reject('decoder_changed')
                if not original_left['odometer']<=endpoint['odometer']<=original_right['odometer']:
                    return reject('odometer_reset')
                if not original_right['soc']<=endpoint['soc']<=original_left['soc']:
                    return reject('soc_increase')
        row.update(start_time=left['time'],start_boundary_source=left['source'],end_time=right['time'],
                   end_boundary_source=right['source'],
                   reference_gap_seconds=(current['start_time']-right['time'])/1000
                   if right['source'] in ('precharge_observation','previous_trip_end','precharge_parked_observation')
                   else None)
        if left['decoder'] and right['decoder'] and left['decoder']!=right['decoder']:return reject('decoder_changed')
        cap,other=previous['battery_capacity_kwh'],current['battery_capacity_kwh']
        if cap is None or other is None:return reject('missing_capacity')
        if abs(cap-other)>.000001:return reject('capacity_changed')
        distance=right['odometer']-left['odometer'];drop=left['soc']-right['soc']
        row.update(start_soc=left['soc'],end_soc=right['soc'],soc_drop=drop,distance_km=round(distance,6))
        if distance<0:return reject('odometer_reset')
        if distance==0:return reject('no_distance')
        if distance/((right['time']-left['time'])/3600000)>400:return reject('odometer_jump')
        if drop<0:return reject('soc_increase')
        short_sample = drop<MIN_SOC_DROP or distance<MIN_DISTANCE_KM
        aggregate_only = short_sample and recovered_distance and right['source']=='precharge_parked_observation' and drop>0
        if short_sample and not aggregate_only:
            return reject('soc_resolution' if drop<MIN_SOC_DROP else 'short_distance')
        energy=cap*drop/100
        row.update(estimated_kwh=round(energy,6), aggregate_only=aggregate_only,
                   kwh_per_100km=None if aggregate_only else energy/distance*100)
        book=books.get(previous['id'],{})
        fee=number(book.get('actual_cents'),0,100000000);meter=number(book.get('metered_kwh'),.000001,10000)
        if fee is not None and meter is not None:
            price=fee/meter
            row.update(reference_cents_per_kwh=price,estimated_cents=energy*price)
        return row

    def _open_interval(self, vehicle, previous, window, now, starts, invalid, connection):
        result = dict(start_time=previous['end_time'], status='waiting')
        capacity = previous['battery_capacity_kwh']
        if (invalid or capacity is None or any(previous['report']['quality'].values())
                or bisect_right(starts, previous['end_time']) < len(starts)):
            return result
        left = (_boundary(previous, 'end') or self._charge_end_observation(
            vehicle, previous, _connection=connection))
        if not left:
            return result
        if left['time'] < window['start']:
            original = left
            left = self._boundary_observation(vehicle, window['start'], min(now, window['start']+DAY-1),
                                        opening=True, _connection=connection)
            if (not left or (original['decoder'] and original['decoder']!=left['decoder'])
                    or left['soc']>original['soc'] or left['odometer']<original['odometer']):
                return result
        right = self._boundary_observation(vehicle, left['time']+1, now, opening=False, _connection=connection)
        if (not right or (left['decoder'] and left['decoder']!=right['decoder'])
                or self._intermediate_charge(vehicle,previous['end_time'],now+1,_connection=connection)):
            return result
        distance = right['odometer']-left['odometer']
        drop = left['soc']-right['soc']
        if distance <= 0 or drop <= 0 or distance/((right['time']-left['time'])/3600000)>400:
            return result
        return dict(status='provisional',start_time=left['time'],end_time=right['time'],
                    distance_km=round(distance,6),start_soc=left['soc'],end_soc=right['soc'],
                    estimated_kwh=round(capacity*drop/100,6))

    def query(self, vehicle, window, now, books):
        with self.events.connect() as db:
            if db is not None:
                db.execute('BEGIN')
            return self._query(vehicle, window, now, books, db)

    def _query(self, vehicle, window, now, books, connection):
        upper=max(window['start'],min(window['end'],now+1))
        search_end=min(upper+180*DAY,now+1)
        charges,invalid,starts=self._charges(vehicle,max(0,window['start']-180*DAY),search_end,_connection=connection)
        rows=[];previous=None
        for charge in charges:
            check_cancelled()
            future=charge['end_time']>=upper
            within_month=window['start']<=charge['end_time']<upper
            crosses_end=(future and previous and previous['end_time']<upper
                         and charge['start_time'] is not None and charge['start_time']>window['start'])
            if charge['visible'] and (within_month or crosses_end):
                row=self._interval(previous,charge,books,invalid,starts,vehicle,window=window,_connection=connection)
                if row is not None:
                    rows.append(row)
            if future:
                break
            previous=charge
        valid=[r for r in rows if r['reason'] is None]
        priced=[r for r in valid if r['estimated_cents'] is not None]
        distance=total(r['distance_km'] for r in valid);energy=total(r['estimated_kwh'] for r in valid)
        priced_distance=total(r['distance_km'] for r in priced);cents=total(r['estimated_cents'] for r in priced)
        current_month=window['start']<=now<window['end']
        open_interval=(self._open_interval(vehicle,previous,window,now,starts,invalid,connection)
                       if current_month and previous and previous['visible'] else None)
        return dict(records=list(reversed(rows)),open_interval=open_interval,
                    rules=dict(min_distance_km=MIN_DISTANCE_KM,min_soc_drop=MIN_SOC_DROP,history_days=180),
                    quality=dict(undated_charge_count=invalid),
                    summary=dict(interval_count=len(rows),valid_count=len(valid),excluded_count=len(rows)-len(valid),
                                 reference_count=sum(r['start_boundary_source']!='charge_end' or r['end_boundary_source']!='charge_start' for r in valid),
                                 distance_km=distance,estimated_kwh=energy,
                                 kwh_per_100km=energy/distance*100 if distance and energy is not None else None,
                                 priced_count=len(priced),priced_distance_km=priced_distance,estimated_cents=cents,
                                 cents_per_100km=cents/priced_distance*100 if priced_distance and cents is not None else None))
