import { createClient } from "@/utils/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
    try {
        const supabase = await createClient();

        // Puedes pasar '?month=05&year=2026' en la URL para filtrar
        const { searchParams } = new URL(request.url);
        const month = searchParams.get('month');
        const year = searchParams.get('year');

        let query = supabase.from('generated_shifts').select(`
            id,
            date,
            start_time,
            end_time,
            location_id,
            assignments:shift_assignments(
                is_captain,
                volunteer_id
            )
        `).order('date', { ascending: true });

        // Si se enviaron parámetros de fecha, filtramos
        if (month && year) {
            const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
            const daysInMonth = new Date(Number(year), Number(month), 0).getDate();
            const endDate = `${year}-${String(month).padStart(2, '0')}-${daysInMonth}`;
            
            query = query.gte('date', startDate).lte('date', endDate);
        }

        const { data: shifts, error: shiftsError } = await query;

        if (shiftsError) {
            return NextResponse.json({ success: false, error: shiftsError.message }, { status: 500 });
        }

        // Obtener locations y volunteers para cruzar la data
        const { data: locations } = await supabase.from('locations').select('id, name');
        const { data: volunteers } = await supabase.from('volunteers').select('*'); // Traemos todo para incluir número de teléfono si lo agregas luego

        // Formatear los datos para que n8n los consuma fácilmente
        const formattedData = shifts?.map((shift) => {
            const loc = locations?.find((l) => l.id === shift.location_id);
            const assignments = Array.isArray(shift.assignments) ? shift.assignments : [];
            
            const mappedAssignments = assignments.map((a: any) => {
                const vol = volunteers?.find((v) => v.id === a.volunteer_id);
                return {
                    volunteer_id: a.volunteer_id,
                    full_name: vol?.full_name || 'Desconocido',
                    role: vol?.role || 'Desconocido',
                    is_captain: a.is_captain,
                    // Si en el futuro agregas un campo 'phone' o 'whatsapp' en la base de datos, 
                    // aparecerá automáticamente aquí:
                    phone: vol?.phone || vol?.whatsapp || null 
                };
            });

            return {
                shift_id: shift.id,
                date: shift.date,
                start_time: shift.start_time,
                end_time: shift.end_time,
                location: loc?.name || 'Desconocido',
                captains: mappedAssignments.filter(a => a.is_captain),
                volunteers: mappedAssignments.filter(a => !a.is_captain)
            };
        });

        return NextResponse.json({ success: true, count: formattedData?.length || 0, data: formattedData });
        
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
