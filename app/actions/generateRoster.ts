"use server"

import { requireAuthenticatedClient } from "@/utils/supabase/auth";
import { getMonthRange } from "@/utils/dates";

// --- TIPOS ---
type Vol = {
    id: string;
    full_name: string;
    role: 'Capitan' | 'Voluntario';
    group_id: string | null;
    notes: string | null;
    availabilities: { day_of_week: string; start_time: string }[];
};

type Assignment = {
    shift_id: string;
    volunteer_id: string;
    is_captain: boolean;
};

type Tracker = Record<string, { count: number; lastDay: number }>;

export async function generateRoster(month: number, year: number) {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) {
        return { success: false, msg: "No autorizado. Inicia sesión nuevamente." };
    }

    // 1. FECHAS
    const { startStr, endStr, daysInMonth } = getMonthRange(month, year);

    const { error: deleteError } = await supabase
        .from('generated_shifts')
        .delete()
        .gte('date', startStr)
        .lte('date', endStr);

    if (deleteError) {
        return { success: false, msg: "Error limpiando turnos previos: " + deleteError.message };
    }

    // 2. DATOS
    const [
        { data: volunteers, error: volError },
        { data: slots, error: slotsError },
        { data: locations, error: locError },
    ] = await Promise.all([
        supabase.from('volunteers').select('*, availabilities(*)'),
        supabase.from('weekly_slots').select('*'),
        supabase.from('locations').select('*'),
    ]);

    if (volError || slotsError || locError) {
        return {
            success: false,
            msg: volError?.message || slotsError?.message || locError?.message || "Error cargando datos",
        };
    }

    if (!volunteers || !slots || !locations) return { success: false, msg: "Faltan datos base" };

    const tracker: Tracker = {};
    volunteers.forEach(v => { tracker[v.id] = { count: 0, lastDay: -999 }; });

    const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

    // FUNCIÓN DE ORDENAMIENTO EQUITATIVO (La clave para el Mínimo 1 turno)
    // Prioriza a quien tenga menos turnos. Si empatan, usa random.
    const fairSort = (a: Vol, b: Vol) => {
        const countA = tracker[a.id].count;
        const countB = tracker[b.id].count;
        if (countA !== countB) return countA - countB; // El que tenga menos va primero
        return Math.random() - 0.5; // Desempate aleatorio
    };

    // 3. BUCLE
    for (let day = 1; day <= daysInMonth; day++) {
        const dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
        const dayName = daysOfWeek[dateObj.getUTCDay()];
        const dateStr = dateObj.toISOString().split('T')[0];

        const dailySlots = slots.filter(s => s.day_of_week === dayName);
        if (dailySlots.length === 0) continue;

        for (const slot of dailySlots) {
            const slotStart = slot.start_time.slice(0, 5);

            const { data: newShift, error: insertShiftError } = await supabase
                .from('generated_shifts')
                .insert({
                    date: dateStr,
                    start_time: slot.start_time,
                    end_time: slot.end_time,
                    location_id: slot.location_id
                })
                .select()
                .single();

            if (insertShiftError || !newShift) continue;

            const locationName = locations.find(l => l.id === slot.location_id)?.name || "";
            const assignments: Assignment[] = [];
            const assignedIds: string[] = [];
            let captainFound = false;

            // --- FASE 1: CAPITÁN ---
            let potentialCaptains = (volunteers as Vol[]).filter(v =>
                v.role === 'Capitan' &&
                checkAvailabilityStrict(v, dayName, slotStart) &&
                checkRules(v, day, tracker, locationName)
            );

            // APLICAMOS ORDENAMIENTO EQUITATIVO
            potentialCaptains = potentialCaptains.sort(fairSort);

            for (const cap of potentialCaptains) {
                if (cap.group_id) {
                    const partner = (volunteers as Vol[]).find(v => v.group_id === cap.group_id && v.id !== cap.id);
                    if (partner && checkAvailabilityStrict(partner, dayName, slotStart) && checkRules(partner, day, tracker, locationName)) {
                        addAssignment(assignments, assignedIds, newShift.id, cap, true);
                        addAssignment(assignments, assignedIds, newShift.id, partner, partner.role === 'Capitan');
                        updateTracker(tracker, cap.id, partner.id, day);
                        captainFound = true;
                        break;
                    }
                } else {
                    addAssignment(assignments, assignedIds, newShift.id, cap, true);
                    updateTracker(tracker, cap.id, null, day);
                    captainFound = true;
                    break;
                }
            }

            if (!captainFound) continue;

            // --- FASE 2: VOLUNTARIOS ---
            let spotsLeft = 3 - assignments.length;

            if (spotsLeft > 0) {
                let candidates = (volunteers as Vol[]).filter(v =>
                    !assignedIds.includes(v.id) &&
                    checkAvailabilityStrict(v, dayName, slotStart) &&
                    checkRules(v, day, tracker, locationName)
                );

                // APLICAMOS ORDENAMIENTO EQUITATIVO TAMBIÉN AQUÍ
                candidates = candidates.sort(fairSort);

                for (const cand of candidates) {
                    if (spotsLeft <= 0) break;

                    if (cand.group_id) {
                        const partner = (volunteers as Vol[]).find(v => v.group_id === cand.group_id && v.id !== cand.id);
                        if (partner && !assignedIds.includes(partner.id) && spotsLeft >= 2 && checkAvailabilityStrict(partner, dayName, slotStart) && checkRules(partner, day, tracker, locationName)) {
                            addAssignment(assignments, assignedIds, newShift.id, cand, cand.role === 'Capitan');
                            addAssignment(assignments, assignedIds, newShift.id, partner, partner.role === 'Capitan');
                            updateTracker(tracker, cand.id, partner.id, day);
                            spotsLeft -= 2;
                        }
                    } else {
                        addAssignment(assignments, assignedIds, newShift.id, cand, cand.role === 'Capitan');
                        updateTracker(tracker, cand.id, null, day);
                        spotsLeft -= 1;
                    }
                }
            }

            if (assignments.length > 0) {
                const { error: assignError } = await supabase.from('shift_assignments').insert(assignments);
                if (assignError) {
                    return { success: false, msg: "Error guardando asignaciones: " + assignError.message };
                }
            }
        }
    }

    return { success: true, msg: "Cuadrante generado." };
}

// --- HELPERS ---
function addAssignment(list: Assignment[], ids: string[], shiftId: string, vol: Vol, isCap: boolean) {
    list.push({ shift_id: shiftId, volunteer_id: vol.id, is_captain: isCap });
    ids.push(vol.id);
}

function updateTracker(tracker: Tracker, id1: string, id2: string | null, day: number) {
    if (tracker[id1]) { tracker[id1].count++; tracker[id1].lastDay = day; }
    if (id2 && tracker[id2]) { tracker[id2].count++; tracker[id2].lastDay = day; }
}

function checkAvailabilityStrict(vol: Vol, targetDayName: string, targetTime: string) {
    return vol.availabilities.some(a => {
        const availDay = a.day_of_week.trim();
        const availTime = a.start_time.slice(0, 5);
        return availDay === targetDayName && availTime === targetTime;
    });
}

function checkRules(vol: Vol, currentDayNum: number, tracker: Tracker, locName: string) {
    const stats = tracker[vol.id];
    if (!stats) return false;
    if (stats.count >= 4) return false; // Max 4
    if (currentDayNum - stats.lastDay < 3) return false; // Descanso
    if (vol.notes && vol.notes.toLowerCase().includes('mercado') && !locName.toLowerCase().includes('mercado')) return false;
    return true;
}
