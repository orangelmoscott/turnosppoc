"use server"
import { requireAuthenticatedClient } from "@/utils/supabase/auth";
import { revalidatePath } from "next/cache";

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
