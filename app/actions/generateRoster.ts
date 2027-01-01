"use server"

import { revalidatePath } from "next/cache";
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

type PlannedAssignment = {
    volunteer_id: string;
    is_captain: boolean;
};

type PlannedShift = {
    date: string;
    start_time: string;
    end_time: string;
    location_id: string;
    assignments: PlannedAssignment[];
};

type Tracker = Record<string, { count: number; lastDay: number }>;

export type GenerateRosterOptions = {
    confirmOverwrite?: boolean;
};

export type GenerateRosterResult = {
    success: boolean;
    msg: string;
    code?: 'CONFIRM_REQUIRED' | 'NO_SLOTS' | 'INVALID_PARAMS' | 'UNAUTHORIZED' | 'ERROR';
    existingCount?: number;
};

export async function generateRoster(
    month: number,
    year: number,
    options?: GenerateRosterOptions
): Promise<GenerateRosterResult> {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) {
        return { success: false, code: 'UNAUTHORIZED', msg: "No autorizado. Inicia sesión nuevamente." };
    }

    // 1. VALIDAR PARÁMETROS
    if (
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12 ||
        !Number.isInteger(year) ||
        year < 2000 ||
        year > 2100
    ) {
        return { success: false, code: 'INVALID_PARAMS', msg: "Mes o año inválido." };
    }

    const { startStr, endStr, daysInMonth } = getMonthRange(month, year);

    // 2. DEFENSA EN SERVIDOR: Evitar sobrescribir turnos existentes sin confirmación explícita
    const { count: existingCount, error: countError } = await supabase
        .from('generated_shifts')
        .select('id', { count: 'exact', head: true })
        .gte('date', startStr)
        .lte('date', endStr);

    if (countError) {
        return { success: false, code: 'ERROR', msg: "Error verificando turnos existentes: " + countError.message };
    }

    if ((existingCount ?? 0) > 0 && options?.confirmOverwrite !== true) {
        return {
            success: false,
            code: 'CONFIRM_REQUIRED',
            existingCount: existingCount ?? 0,
            msg: `Ya existen ${existingCount} turnos en este mes. Confirma la sobrescritura para continuar.`,
        };
    }

    // 3. CARGAR DATOS BASE (antes de borrar nada)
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
            code: 'ERROR',
            msg: volError?.message || slotsError?.message || locError?.message || "Error cargando datos",
        };
    }

    if (!volunteers || !slots || !locations) {
        return { success: false, code: 'ERROR', msg: "Faltan datos base" };
    }

    // 4. CALCULAR TODO EL PLAN EN MEMORIA ANTES DE BORRAR
    const tracker: Tracker = {};
    volunteers.forEach(v => { tracker[v.id] = { count: 0, lastDay: -999 }; });

    const daysOfWeek = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

    // Prioriza a quien tenga menos turnos; desempate aleatorio
    const fairSort = (a: Vol, b: Vol) => {
        const countA = tracker[a.id].count;
        const countB = tracker[b.id].count;
        if (countA !== countB) return countA - countB;
        return Math.random() - 0.5;
    };

    const plannedShifts: PlannedShift[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
        const dayName = daysOfWeek[dateObj.getUTCDay()];
        const dateStr = dateObj.toISOString().split('T')[0];

        const dailySlots = slots.filter(s => s.day_of_week === dayName);
        if (dailySlots.length === 0) continue;

        for (const slot of dailySlots) {
            const slotStart = slot.start_time.slice(0, 5);
            const locationName = locations.find(l => l.id === slot.location_id)?.name || "";
            const assignments: PlannedAssignment[] = [];
            const assignedIds: string[] = [];
            let captainFound = false;

            // --- FASE 1: CAPITÁN ---
            const potentialCaptains = (volunteers as Vol[])
                .filter(v =>
                    v.role === 'Capitan' &&
                    checkAvailabilityStrict(v, dayName, slotStart) &&
                    checkRules(v, day, tracker, locationName)
                )
                .sort(fairSort);

            for (const cap of potentialCaptains) {
                if (cap.group_id) {
                    const partner = (volunteers as Vol[]).find(v => v.group_id === cap.group_id && v.id !== cap.id);
                    if (partner && checkAvailabilityStrict(partner, dayName, slotStart) && checkRules(partner, day, tracker, locationName)) {
                        addPlannedAssignment(assignments, assignedIds, cap, true);
                        addPlannedAssignment(assignments, assignedIds, partner, partner.role === 'Capitan');
                        updateTracker(tracker, cap.id, partner.id, day);
                        captainFound = true;
                        break;
                    }
                } else {
                    addPlannedAssignment(assignments, assignedIds, cap, true);
                    updateTracker(tracker, cap.id, null, day);
                    captainFound = true;
                    break;
                }
            }

            if (captainFound) {
                // --- FASE 2: VOLUNTARIOS ---
                let spotsLeft = 3 - assignments.length;

                if (spotsLeft > 0) {
                    const candidates = (volunteers as Vol[])
                        .filter(v =>
                            !assignedIds.includes(v.id) &&
                            checkAvailabilityStrict(v, dayName, slotStart) &&
                            checkRules(v, day, tracker, locationName)
                        )
                        .sort(fairSort);

                    for (const cand of candidates) {
                        if (spotsLeft <= 0) break;

                        if (cand.group_id) {
                            const partner = (volunteers as Vol[]).find(v => v.group_id === cand.group_id && v.id !== cand.id);
                            if (partner && !assignedIds.includes(partner.id) && spotsLeft >= 2 && checkAvailabilityStrict(partner, dayName, slotStart) && checkRules(partner, day, tracker, locationName)) {
                                addPlannedAssignment(assignments, assignedIds, cand, cand.role === 'Capitan');
                                addPlannedAssignment(assignments, assignedIds, partner, partner.role === 'Capitan');
                                updateTracker(tracker, cand.id, partner.id, day);
                                spotsLeft -= 2;
                            }
                        } else {
                            addPlannedAssignment(assignments, assignedIds, cand, cand.role === 'Capitan');
                            updateTracker(tracker, cand.id, null, day);
                            spotsLeft -= 1;
                        }
                    }
                }
            }

            plannedShifts.push({
                date: dateStr,
                start_time: slot.start_time,
                end_time: slot.end_time,
                location_id: slot.location_id,
                assignments,
            });
        }
    }

    if (plannedShifts.length === 0) {
        return {
            success: false,
            code: 'NO_SLOTS',
            msg: "No hay horarios base configurados para generar este mes. No se borró ningún turno.",
        };
    }

    // 5. REEMPLAZAR EN LOTE (2 inserts en lugar de decenas secuenciales)
    const { error: deleteError } = await supabase
        .from('generated_shifts')
        .delete()
        .gte('date', startStr)
        .lte('date', endStr);

    if (deleteError) {
        return { success: false, code: 'ERROR', msg: "Error limpiando turnos previos: " + deleteError.message };
    }

    const { data: insertedShifts, error: insertShiftError } = await supabase
        .from('generated_shifts')
        .insert(
            plannedShifts.map(s => ({
                date: s.date,
                start_time: s.start_time,
                end_time: s.end_time,
                location_id: s.location_id,
            }))
        )
        .select('id, date, start_time, end_time, location_id');

    if (insertShiftError || !insertedShifts) {
        return {
            success: false,
            code: 'ERROR',
            msg: "Error creando los nuevos turnos: " + (insertShiftError?.message || "respuesta vacía"),
        };
    }

    // Cola por clave compuesta para asociar IDs con exactitud incluso si hubiera slots duplicados
    const shiftIdQueues = new Map<string, string[]>();
    const makeKey = (date: string, start: string, end: string, locId: string) =>
        `${date}|${start.slice(0, 5)}|${end.slice(0, 5)}|${locId}`;

    insertedShifts.forEach(s => {
        const key = makeKey(s.date, s.start_time, s.end_time, s.location_id);
        const queue = shiftIdQueues.get(key) || [];
        queue.push(s.id);
        shiftIdQueues.set(key, queue);
    });

    const assignmentRows: { shift_id: string; volunteer_id: string; is_captain: boolean }[] = [];
    for (const shift of plannedShifts) {
        const key = makeKey(shift.date, shift.start_time, shift.end_time, shift.location_id);
        const shiftId = shiftIdQueues.get(key)?.shift();
        if (!shiftId) continue;

        for (const a of shift.assignments) {
            assignmentRows.push({
                shift_id: shiftId,
                volunteer_id: a.volunteer_id,
                is_captain: a.is_captain,
            });
        }
    }

    if (assignmentRows.length > 0) {
        const { error: assignError } = await supabase.from('shift_assignments').insert(assignmentRows);
        if (assignError) {
            return {
                success: false,
                code: 'ERROR',
                msg: "Los turnos se crearon, pero fallaron algunas asignaciones: " + assignError.message,
            };
        }
    }

    revalidatePath('/admin/cuadrantes');
    return {
        success: true,
        msg: `Cuadrante generado correctamente (${insertedShifts.length} turnos y ${assignmentRows.length} asignaciones).`,
    };
}

// --- HELPERS ---
function addPlannedAssignment(list: PlannedAssignment[], ids: string[], vol: Vol, isCap: boolean) {
    list.push({ volunteer_id: vol.id, is_captain: isCap });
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
