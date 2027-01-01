"use server"
import { requireAuthenticatedClient } from "@/utils/supabase/auth";
import { revalidatePath } from "next/cache";

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;

function isValidDateString(dateStr: string): boolean {
    if (!DATE_REGEX.test(dateStr)) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const check = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    return check.getUTCFullYear() === y && check.getUTCMonth() === m - 1 && check.getUTCDate() === d;
}

function normalizeTime(timeStr: string): string | null {
    if (!TIME_REGEX.test(timeStr)) return null;
    const [h, m] = timeStr.split(':').map(Number);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`;
}

export type CreateManualShiftInput = {
    date: string;
    start_time: string;
    end_time: string;
    location_id: string;
    volunteer_ids?: string[];
    allowDuplicate?: boolean;
};

export type UpdateManualShiftInput = {
    shift_id: string;
    date: string;
    start_time: string;
    end_time: string;
    location_id: string;
    allowDuplicate?: boolean;
};

export type ManualShiftActionResult = {
    success: boolean;
    msg?: string;
    code?: 'UNAUTHORIZED' | 'INVALID_INPUT' | 'DUPLICATE_SHIFT' | 'ERROR';
    shiftId?: string;
};

export async function createManualShift(input: CreateManualShiftInput): Promise<ManualShiftActionResult> {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) {
        return { success: false, code: 'UNAUTHORIZED', msg: "No autorizado. Inicia sesión nuevamente." };
    }

    const startNormalized = normalizeTime(input.start_time);
    const endNormalized = normalizeTime(input.end_time);

    if (!isValidDateString(input.date)) {
        return { success: false, code: 'INVALID_INPUT', msg: "La fecha del turno no es válida." };
    }
    if (!startNormalized || !endNormalized) {
        return { success: false, code: 'INVALID_INPUT', msg: "Las horas de inicio o fin no son válidas." };
    }
    if (endNormalized <= startNormalized) {
        return { success: false, code: 'INVALID_INPUT', msg: "La hora de fin debe ser posterior a la hora de inicio." };
    }
    if (!input.location_id) {
        return { success: false, code: 'INVALID_INPUT', msg: "Debes seleccionar una ubicación." };
    }

    // Verificar que la ubicación existe
    const { data: loc, error: locError } = await supabase
        .from('locations')
        .select('id')
        .eq('id', input.location_id)
        .single();

    if (locError || !loc) {
        return { success: false, code: 'INVALID_INPUT', msg: "La ubicación seleccionada no existe." };
    }

    // Comprobar si ya existe un turno en la misma fecha, hora de inicio y ubicación
    if (!input.allowDuplicate) {
        const { data: sameDayShifts, error: dupError } = await supabase
            .from('generated_shifts')
            .select('id, start_time')
            .eq('date', input.date)
            .eq('location_id', input.location_id);

        if (dupError) {
            return { success: false, code: 'ERROR', msg: dupError.message };
        }

        const startHHMM = startNormalized.slice(0, 5);
        const hasDuplicate = sameDayShifts?.some(s => s.start_time.slice(0, 5) === startHHMM);
        if (hasDuplicate) {
            return {
                success: false,
                code: 'DUPLICATE_SHIFT',
                msg: "Ya existe un turno en esa misma fecha, hora de inicio y ubicación.",
            };
        }
    }

    // Insertar el nuevo turno alternativo
    const { data: createdShift, error: insertError } = await supabase
        .from('generated_shifts')
        .insert({
            date: input.date,
            start_time: startNormalized,
            end_time: endNormalized,
            location_id: input.location_id,
        })
        .select('id')
        .single();

    if (insertError || !createdShift) {
        return { success: false, code: 'ERROR', msg: insertError?.message || "Error creando el turno." };
    }

    // Asignar participantes iniciales si se indicaron (calculando is_captain desde BD)
    const uniqueVolunteerIds = Array.from(new Set((input.volunteer_ids || []).filter(Boolean)));
    if (uniqueVolunteerIds.length > 0) {
        const { data: vols, error: volsError } = await supabase
            .from('volunteers')
            .select('id, role')
            .in('id', uniqueVolunteerIds);

        if (volsError) {
            revalidatePath('/admin/cuadrantes');
            return {
                success: false,
                code: 'ERROR',
                shiftId: createdShift.id,
                msg: "El turno se creó, pero hubo un error leyendo los voluntarios: " + volsError.message,
            };
        }

        if (vols && vols.length > 0) {
            const rows = vols.map(v => ({
                shift_id: createdShift.id,
                volunteer_id: v.id,
                is_captain: v.role === 'Capitan',
            }));

            const { error: assignError } = await supabase.from('shift_assignments').insert(rows);
            if (assignError) {
                revalidatePath('/admin/cuadrantes');
                return {
                    success: false,
                    code: 'ERROR',
                    shiftId: createdShift.id,
                    msg: "El turno se creó, pero falló la asignación inicial: " + assignError.message,
                };
            }
        }
    }

    revalidatePath('/admin/cuadrantes');
    return { success: true, shiftId: createdShift.id, msg: "Turno alternativo creado correctamente." };
}

export async function updateManualShift(input: UpdateManualShiftInput): Promise<ManualShiftActionResult> {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) {
        return { success: false, code: 'UNAUTHORIZED', msg: "No autorizado. Inicia sesión nuevamente." };
    }

    if (!input.shift_id) {
        return { success: false, code: 'INVALID_INPUT', msg: "Falta el identificador del turno." };
    }

    const startNormalized = normalizeTime(input.start_time);
    const endNormalized = normalizeTime(input.end_time);

    if (!isValidDateString(input.date)) {
        return { success: false, code: 'INVALID_INPUT', msg: "La fecha del turno no es válida." };
    }
    if (!startNormalized || !endNormalized) {
        return { success: false, code: 'INVALID_INPUT', msg: "Las horas de inicio o fin no son válidas." };
    }
    if (endNormalized <= startNormalized) {
        return { success: false, code: 'INVALID_INPUT', msg: "La hora de fin debe ser posterior a la hora de inicio." };
    }
    if (!input.location_id) {
        return { success: false, code: 'INVALID_INPUT', msg: "Debes seleccionar una ubicación." };
    }

    const { data: loc, error: locError } = await supabase
        .from('locations')
        .select('id')
        .eq('id', input.location_id)
        .single();

    if (locError || !loc) {
        return { success: false, code: 'INVALID_INPUT', msg: "La ubicación seleccionada no existe." };
    }

    if (!input.allowDuplicate) {
        const { data: sameDayShifts, error: dupError } = await supabase
            .from('generated_shifts')
            .select('id, start_time')
            .eq('date', input.date)
            .eq('location_id', input.location_id)
            .neq('id', input.shift_id);

        if (dupError) {
            return { success: false, code: 'ERROR', msg: dupError.message };
        }

        const startHHMM = startNormalized.slice(0, 5);
        const hasDuplicate = sameDayShifts?.some(s => s.start_time.slice(0, 5) === startHHMM);
        if (hasDuplicate) {
            return {
                success: false,
                code: 'DUPLICATE_SHIFT',
                msg: "Ya existe otro turno en esa misma fecha, hora de inicio y ubicación.",
            };
        }
    }

    const { error: updateError } = await supabase
        .from('generated_shifts')
        .update({
            date: input.date,
            start_time: startNormalized,
            end_time: endNormalized,
            location_id: input.location_id,
        })
        .eq('id', input.shift_id);

    if (updateError) {
        return { success: false, code: 'ERROR', msg: updateError.message };
    }

    revalidatePath('/admin/cuadrantes');
    return { success: true, shiftId: input.shift_id, msg: "Turno actualizado correctamente." };
}

// Añadir manual
export async function addVolunteerToShift(shiftId: string, volunteerId: string) {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) return { success: false, msg: "No autorizado. Inicia sesión nuevamente." };

    // Ver si es capitán
    const { data: vol, error: volError } = await supabase
        .from('volunteers')
        .select('role')
        .eq('id', volunteerId)
        .single();

    if (volError || !vol) {
        return { success: false, msg: volError?.message || "Voluntario no encontrado" };
    }

    const isCaptain = vol.role === 'Capitan';

    const { error } = await supabase.from('shift_assignments').insert({
        shift_id: shiftId,
        volunteer_id: volunteerId,
        is_captain: isCaptain
    });

    if (error) return { success: false, msg: error.message };
    revalidatePath('/admin/cuadrantes');
    return { success: true };
}

export async function removeAssignment(assignmentId: number) {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) return { success: false, msg: "No autorizado. Inicia sesión nuevamente." };

    const { error } = await supabase.from('shift_assignments').delete().eq('id', assignmentId);
    if (error) return { success: false, msg: error.message };

    revalidatePath('/admin/cuadrantes');
    return { success: true };
}

export async function deleteShift(shiftId: string) {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) return { success: false, msg: "No autorizado. Inicia sesión nuevamente." };

    const { error } = await supabase.from('generated_shifts').delete().eq('id', shiftId);
    if (error) return { success: false, msg: error.message };

    revalidatePath('/admin/cuadrantes');
    return { success: true };
}

// --- TRAER TODOS PARA MANUAL ---
// Ya no filtra por disponibilidad. Devuelve la lista completa.
export async function getAllVolunteersForManual(shiftId: string) {
    const { supabase } = await requireAuthenticatedClient();
    if (!supabase) return { success: false as const, data: [], msg: "No autorizado. Inicia sesión nuevamente." };

    // Traer todos los voluntarios ordenados por nombre
    const { data: allVolunteers, error: volError } = await supabase
        .from('volunteers')
        .select('id, full_name, role, group_id')
        .order('full_name');

    if (volError || !allVolunteers) {
        return { success: false as const, data: [], msg: volError?.message || "Error cargando voluntarios" };
    }

    // Solo filtramos los que YA están asignados a ESTE turno específico para no duplicarlos visualmente
    const { data: existingAssignments, error: assignError } = await supabase
        .from('shift_assignments')
        .select('volunteer_id')
        .eq('shift_id', shiftId);

    if (assignError) {
        return { success: false as const, data: [], msg: assignError.message };
    }

    const assignedIds = existingAssignments?.map(a => a.volunteer_id) || [];

    // Devolvemos todos excepto los que ya están dentro de este turno
    return {
        success: true as const,
        data: allVolunteers.filter(v => !assignedIds.includes(v.id)),
    };
}
