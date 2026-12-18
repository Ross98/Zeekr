"""Display-only trip endpoint names from adjacent confirmed charging sessions."""
from bisect import bisect_left, bisect_right

from .charging_places import ChargingPlaces
from .commute_tags import _distance
from .movement_barriers import trip_movement_between
from .parking_destination import _stationary
from .parking_origin import _point, _summary, _telemetry
from .usage_events import MAX_SUMMARY_BYTES, number


ADJACENCY_MS = 60_000


def adjacent_charge_labels(store, events, vehicle, owner, trips, charges):
    candidates = {}
    with events.connect() as db:
        if db is None:
            return {}

        def summary(identity):
            row = db.execute(
                'SELECT summary FROM monitor_events WHERE vehicle=? AND id=? '
                'AND length(CAST(summary AS BLOB))<=?',
                (vehicle, identity, MAX_SUMMARY_BYTES)).fetchone()
            return _summary(row[0]) if row else {}

        for side, charge_side in (('start', 'end'), ('end', 'start')):
            charge_time = charge_side + '_time'
            ordered = sorted((row for row in charges if row[charge_time] is not None),
                             key=lambda row: row[charge_time])
            times = [row[charge_time] for row in ordered]
            for trip in trips:
                if trip['partial'] or trip.get(side + '_place'):
                    continue
                stamp = trip[side + '_time']
                lower, upper = ((stamp - ADJACENCY_MS, stamp) if side == 'start'
                                else (stamp, stamp + ADJACENCY_MS))
                left, right = bisect_left(times, lower), bisect_right(times, upper)
                if right - left != 1:
                    continue
                charge = ordered[left]
                trip_summary, charge_summary = summary(trip['id']), summary(charge['id'])
                trip_point = _point(trip_summary.get(side + '_location'))
                charge_point = _point(charge_summary.get(charge_side + '_location'))
                trip_state = _telemetry(trip_summary, side)
                charge_state = _telemetry(charge_summary, charge_side)
                odometer = number(trip_state.get('odometer'))
                boundary = charge[charge_time]
                if (trip_point is None or charge_point is None
                        or _distance(trip_point, charge_point) > 15
                        or odometer is None or not _stationary(trip_state, stamp, odometer)
                        or not _stationary(charge_state, boundary, odometer)):
                    continue
                if stamp != boundary and trip_movement_between(
                        db, vehicle, min(stamp, boundary), max(stamp, boundary),
                        exclude_event_ids=(trip['id'],)):
                    continue
                candidates[trip['id'], side] = charge

    if not candidates:
        return {}
    linked = {charge['id']: charge for charge in candidates.values()}
    names = ChargingPlaces(events.path, store).timeline_places(owner, vehicle, list(linked.values()))
    result = {}
    for endpoint, charge in candidates.items():
        place = names.get(charge['id'])
        if place and place['decision'] == 'confirmed':
            result[endpoint] = dict(key=None, label=place['label'], source='reference',
                                    decision='automatic', evidence='adjacent_charge', issues=[])
    return result
