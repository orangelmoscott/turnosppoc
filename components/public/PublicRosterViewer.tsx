"use client"
import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Calendar, Search, MapPin, CalendarPlus, Download } from "lucide-react";

type Shift = {
    id: string;
    date: string;
    start_time: string;
    end_time: string;
    locations: { name: string; color: string } | null;
    shift_assignments: {
        id: number;
        volunteer: { id: string; full_name: string; role: string; group_id: string };
        is_captain: boolean;
    }[];
};

export default function PublicRosterViewer() {
    const supabase = createClient();

    // CAMBIO: Obtener mes y año actual de forma explícita
    const today = new Date();
    const currentMonth = today.getMonth() + 1; // getMonth() devuelve 0-11, sumamos 1 para 1-12
    const currentYear = today.getFullYear();

    const [month, setMonth] = useState(currentMonth);
    const [year, setYear] = useState(currentYear);
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [volunteersList, setVolunteersList] = useState<{ id: string, full_name: string }[]>([]);
    const [loading, setLoading] = useState(true);
    const [filterId, setFilterId] = useState("");

    // Función para descargar ICS
    const downloadICS = () => {
        if (!filterId) return alert("Primero selecciona tu nombre en el buscador.");

        const myShifts = shifts.filter(s => s.shift_assignments.some(a => a.volunteer.id === filterId));

        if (myShifts.length === 0) return alert("No tienes turnos asignados este mes.");

        let icsContent = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//GestorTurnos//NONSGML v1.0//EN\nCALSCALE:GREGORIAN\nMETHOD:PUBLISH\n`;

        myShifts.forEach(shift => {
            const assignment = shift.shift_assignments.find(a => a.volunteer.id === filterId);
            const role = assignment?.is_captain ? "CAPITÁN" : "VOLUNTARIO";

            const dateClean = shift.date.replace(/-/g, '');
            const startClean = shift.start_time.replace(/:/g, '').slice(0, 6);
            const endClean = shift.end_time.replace(/:/g, '').slice(0, 6);

            const startDT = `${dateClean}T${startClean}`;
            const endDT = `${dateClean}T${endClean}`;

            const location = shift.locations?.name || "Ubicación General";
            const summary = `Turno Voluntariado (${role})`;
            const description = `Rol: ${role}\\nUbicación: ${location}\\nRecuerda llegar puntual.`;

            icsContent += `BEGIN:VEVENT\n`;
            icsContent += `UID:${shift.id}-${filterId}@tudominio.com\n`;
            icsContent += `DTSTAMP:${new Date().toISOString().replace(/[-:.]/g, '').slice(0, 15)}Z\n`;
            icsContent += `DTSTART:${startDT}\n`;
            icsContent += `DTEND:${endDT}\n`;
            icsContent += `SUMMARY:${summary}\n`;
            icsContent += `DESCRIPTION:${description}\n`;
            icsContent += `LOCATION:${location}\n`;

            icsContent += `BEGIN:VALARM\n`;
            icsContent += `TRIGGER:-P1D\n`;
            icsContent += `ACTION:DISPLAY\n`;
            icsContent += `DESCRIPTION:Recordatorio de Turno Mañana\n`;
            icsContent += `END:VALARM\n`;

            icsContent += `END:VEVENT\n`;
        });

        icsContent += `END:VCALENDAR`;

        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.setAttribute('download', `mis_turnos_${month}_${year}.ics`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const generateGoogleCalendarUrl = (shift: Shift, myAssignment?: any) => {
        const dateClean = shift.date.replace(/-/g, '');
        const startClean = shift.start_time.replace(/:/g, '').slice(0, 6);
        const endClean = shift.end_time.replace(/:/g, '').slice(0, 6);
        const title = encodeURIComponent("Turno Voluntariado");
        const location = encodeURIComponent(shift.locations?.name || "General");
        let details = `Turno asignado.\nRol: ${myAssignment?.is_captain ? 'CAPITÁN' : 'VOLUNTARIO'}`;

        return `https://www.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dateClean}T${startClean}/${dateClean}T${endClean}&details=${encodeURIComponent(details)}&location=${location}&sf=true&output=xml`;
    };

    useEffect(() => {
        const loadVolunteers = async () => {
            const { data } = await supabase.from('volunteers').select('id, full_name').order('full_name');
            if (data) setVolunteersList(data);
        };
        loadVolunteers();
    }, []);

    useEffect(() => {
        fetchShifts();
    }, [month, year]);

    const fetchShifts = async () => {
        setLoading(true);
        const startStr = `${year}-${String(month).padStart(2, '0')}-01`;
        // Calcular el último día del mes correctamente
        const lastDay = new Date(year, month, 0).getDate();
        const endStr = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        const { data } = await supabase
            .from('generated_shifts')
            .select(`
                *,
                locations (name, color),
                shift_assignments (
                    id, is_captain,
                    volunteer:volunteers (id, full_name, role, group_id)
                )
            `)
            .gte('date', startStr)
            .lte('date', endStr)
            .order('date', { ascending: true })
            .order('start_time');

        setShifts(data as any || []);
        setLoading(false);
    };

    const displayedShifts = filterId
        ? shifts.filter(s => s.shift_assignments.some(a => a.volunteer?.id === filterId))
        : shifts;

    const groupedShifts = displayedShifts.reduce((acc, shift) => {
        if (!acc[shift.date]) acc[shift.date] = [];
        acc[shift.date].push(shift);
        return acc;
    }, {} as Record<string, Shift[]>);

    return (
        <div className="space-y-6">
            {/* Barra de Control */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-center sticky top-0 z-20">
                <div className="flex gap-2 items-center">
                    <select value={month} onChange={e => setMonth(Number(e.target.value))} className="border rounded-lg p-2 bg-gray-50 font-medium text-gray-700 outline-none">
                        {Array.from({ length: 12 }, (_, i) => (
                            <option key={i} value={i + 1}>{new Date(0, i).toLocaleString('es', { month: 'long' }).toUpperCase()}</option>
                        ))}
                    </select>
                    <input type="number" value={year} onChange={e => setYear(Number(e.target.value))} className="border rounded-lg p-2 w-20 bg-gray-50 font-medium text-gray-700" />

                    {/* NUEVO: Botón para volver al mes actual */}
                    {(month !== currentMonth || year !== currentYear) && (
                        <button
                            onClick={() => {
                                setMonth(currentMonth);
                                setYear(currentYear);
                            }}
                            className="text-xs bg-blue-50 text-blue-600 px-3 py-2 rounded-lg hover:bg-blue-100 transition font-medium"
                        >
                            Mes Actual
                        </button>
                    )}
                </div>

                <div className="flex flex-col md:flex-row gap-2 w-full md:w-auto">
                    <div className="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200 w-full md:w-auto">
                        <Search size={18} className="text-gray-400" />
                        <select
                            value={filterId}
                            onChange={e => setFilterId(e.target.value)}
                            className="bg-transparent border-none text-sm w-full md:w-64 focus:ring-0 outline-none text-gray-700"
                        >
                            <option value="">🔍 Buscar mi nombre...</option>
                            {volunteersList.map(v => (
                                <option key={v.id} value={v.id}>{v.full_name}</option>
                            ))}
                        </select>
                    </div>

                    {filterId && (
                        <button
                            onClick={downloadICS}
                            className="flex items-center justify-center gap-2 bg-black text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition text-sm font-bold shadow-md animate-in fade-in"
                        >
                            <Download size={16} />
                            Guardar Todo
                        </button>
                    )}
                </div>
            </div>

            {/* Calendario */}
            <div className="space-y-8 pb-10">
                {loading && <div className="text-center py-10 text-gray-400 animate-pulse">Cargando turnos...</div>}

                {!loading && Object.keys(groupedShifts).length === 0 && (
                    <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed">
                        <p className="text-gray-500 font-medium">No se encontraron turnos.</p>
                        {filterId && <p className="text-sm text-gray-400 mt-1">Prueba seleccionando otro mes o quitando el filtro.</p>}
                    </div>
                )}

                {Object.keys(groupedShifts).map(dateKey => {
                    const dateObj = new Date(dateKey);
                    const dayName = dateObj.toLocaleDateString('es-ES', { weekday: 'long' });
                    const formattedDate = dateObj.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

                    return (
                        <div key={dateKey} className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                            <h3 className="text-lg font-bold text-gray-800 mb-3 capitalize flex items-center gap-2 border-b pb-1 mt-6">
                                <span className="bg-black text-white px-2 py-0.5 rounded text-sm">{dayName}</span>
                                <span className="text-gray-500 font-normal">{formattedDate}</span>
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {groupedShifts[dateKey].map(shift => {
                                    const myAssignment = filterId ? shift.shift_assignments.find(a => a.volunteer?.id === filterId) : null;

                                    return (
                                        <div key={shift.id} className={`bg-white border rounded-xl shadow-sm overflow-hidden hover:shadow-md transition duration-200 ${myAssignment ? 'ring-2 ring-blue-500 border-transparent' : 'border-gray-200'}`}>

                                            <div className="p-3 bg-gray-50/80 border-b flex justify-between items-start">
                                                <div className="flex items-center gap-2 text-gray-800 font-bold">
                                                    <Calendar size={16} className="text-blue-600" />
                                                    {shift.start_time.slice(0, 5)} - {shift.end_time.slice(0, 5)}
                                                </div>
                                                {shift.locations && (
                                                    <div className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full text-white shadow-sm" style={{ backgroundColor: shift.locations.color || '#666' }}>
                                                        <MapPin size={10} /> {shift.locations.name}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="p-3 space-y-2">
                                                {shift.shift_assignments.map(assign => {
                                                    const isMe = assign.volunteer?.id === filterId;
                                                    return (
                                                        <div key={assign.id} className={`flex items-center gap-2 text-sm p-1.5 rounded-lg ${isMe ? 'bg-blue-50 ring-1 ring-blue-200 font-bold text-blue-900' : ''}`}>
                                                            <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${assign.is_captain ? 'bg-purple-600' : 'bg-green-500'}`} />
                                                            <span className={`truncate ${assign.is_captain ? 'text-gray-900' : 'text-gray-600'}`}>
                                                                {assign.volunteer?.full_name}
                                                            </span>
                                                            {assign.is_captain && <span className="text-[10px] text-purple-600 border border-purple-200 px-1 rounded ml-auto">CAP</span>}
                                                        </div>
                                                    )
                                                })}
                                            </div>

                                            <div className="px-3 pb-3 pt-1">
                                                <a
                                                    href={generateGoogleCalendarUrl(shift, myAssignment)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="w-full flex items-center justify-center gap-2 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-white hover:text-blue-600 hover:border-blue-200 border border-transparent py-2 rounded-lg transition-all"
                                                >
                                                    <CalendarPlus size={14} />
                                                    Agendar (Solo este)
                                                </a>
                                            </div>

                                        </div>
                                    )
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}