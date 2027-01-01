import crypto from "crypto";
import { createClient } from "@/utils/supabase/server";
import { getMonthRange } from "@/utils/dates";
import { NextResponse } from "next/server";

function isAuthorized(request: Request, expectedKey: string): boolean {
    const authHeader = request.headers.get("authorization");
    const apiKeyHeader = request.headers.get("x-api-key");

    let providedKey = "";
    if (authHeader?.toLowerCase().startsWith("bearer ")) {
        providedKey = authHeader.slice(7).trim();
    } else if (apiKeyHeader) {
        providedKey = apiKeyHeader.trim();
    }

    if (!providedKey) return false;

    const expectedHash = crypto.createHash("sha256").update(expectedKey).digest();
    const providedHash = crypto.createHash("sha256").update(providedKey).digest();
    return crypto.timingSafeEqual(expectedHash, providedHash);
}

export async function GET(request: Request) {
    try {
        const expectedApiKey = process.env.N8N_API_KEY;
        if (!expectedApiKey) {
            return NextResponse.json(
                { success: false, error: "N8N_API_KEY no está configurada en el servidor" },
                { status: 500 }
            );
        }

        if (!isAuthorized(request, expectedApiKey)) {
            return NextResponse.json(
                { success: false, error: "No autorizado" },
                { status: 401 }
            );
        }

        const supabase = await createClient();

        // Puedes pasar '?month=05&year=2026' en la URL para filtrar
        const { searchParams } = new URL(request.url);
        const month = searchParams.get("month");
        const year = searchParams.get("year");

        let query = supabase
            .from("generated_shifts")
            .select(`
                id,
                date,
                start_time,
                end_time,
                location_id,
                assignments:shift_assignments(
                    is_captain,
                    volunteer_id
                )
            `)
            .order("date", { ascending: true });

        // Si se enviaron parámetros de fecha, validamos y filtramos
        if (month || year) {
            const monthNum = Number(month);
            const yearNum = Number(year);

            if (
                !month ||
                !year ||
                !Number.isInteger(monthNum) ||
                monthNum < 1 ||
                monthNum > 12 ||
                !Number.isInteger(yearNum) ||
                yearNum < 2000 ||
                yearNum > 2100
            ) {
                return NextResponse.json(
                    { success: false, error: "Parámetros month/year inválidos" },
                    { status: 400 }
                );
            }

            const { startStr, endStr } = getMonthRange(monthNum, yearNum);
            query = query.gte("date", startStr).lte("date", endStr);
        }

        const { data: shifts, error: shiftsError } = await query;
        if (shiftsError) {
            return NextResponse.json({ success: false, error: shiftsError.message }, { status: 500 });
        }

        const [{ data: locations, error: locError }, { data: volunteers, error: volError }] =
            await Promise.all([
                supabase.from("locations").select("id, name"),
                supabase.from("volunteers").select("id, full_name, role, phone"),
            ]);

        if (locError || volError) {
            return NextResponse.json(
                { success: false, error: locError?.message || volError?.message },
                { status: 500 }
            );
        }

        const formattedData = shifts?.map((shift) => {
            const loc = locations?.find((l) => l.id === shift.location_id);
            const assignments = Array.isArray(shift.assignments) ? shift.assignments : [];

            const mappedAssignments = assignments.map((a: { is_captain: boolean; volunteer_id: string }) => {
                const vol = volunteers?.find((v) => v.id === a.volunteer_id);
                return {
                    volunteer_id: a.volunteer_id,
                    full_name: vol?.full_name || "Desconocido",
                    role: vol?.role || "Desconocido",
                    is_captain: a.is_captain,
                    phone: vol?.phone || null,
                };
            });

            return {
                shift_id: shift.id,
                date: shift.date,
                start_time: shift.start_time,
                end_time: shift.end_time,
                location: loc?.name || "Desconocido",
                captains: mappedAssignments.filter((a) => a.is_captain),
                volunteers: mappedAssignments.filter((a) => !a.is_captain),
            };
        });

        return NextResponse.json({
            success: true,
            count: formattedData?.length || 0,
            data: formattedData,
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Error interno";
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
