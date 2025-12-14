"use server"
import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";

// Añadir manual
export async function addVolunteerToShift(shiftId: string, volunteerId: string) {
    const supabase = await createClient();

    // Ver si es capitán
    const { data: vol } = await supabase.from('volunteers').select('role').eq('id', volunteerId).single();
    const isCaptain = vol?.role === 'Capitan';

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
    const supabase = await createClient();
    await supabase.from('shift_assignments').delete().eq('id', assignmentId);
    revalidatePath('/admin/cuadrantes');
    return { success: true };
}

export async function deleteShift(shiftId: string) {
    const supabase = await createClient();
    await supabase.from('generated_shifts').delete().eq('id', shiftId);
    revalidatePath('/admin/cuadrantes');
    return { success: true };
}

// --- NUEVA FUNCIÓN: TRAER TODOS PARA MANUAL ---
// Ya no filtra por disponibilidad. Devuelve la lista completa.
export async function getAllVolunteersForManual(shiftId: string) {
    const supabase = await createClient();

    // Traer todos los voluntarios ordenados por nombre
    const { data: allVolunteers } = await supabase
        .from('volunteers')
        .select('*')
        .order('full_name');

    if (!allVolunteers) return [];

    // Solo filtramos los que YA están asignados a ESTE turno específico para no duplicarlos visualmente
    const { data: existingAssignments } = await supabase
        .from('shift_assignments')
        .select('volunteer_id')
        .eq('shift_id', shiftId);

    const assignedIds = existingAssignments?.map(a => a.volunteer_id) || [];

    // Devolvemos todos excepto los que ya están dentro de este turno
    return allVolunteers.filter(v => !assignedIds.includes(v.id));
}