"use client"
import { useState, useEffect, useCallback, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { generateRoster } from "@/app/actions/generateRoster";
import dynamic from "next/dynamic";
import { RosterPdfDocument } from "./RosterPdfDocument";
import GenerateSafetyModal from "./GenerateSafetyModal";
import ShiftEditorModal, {
    EditableShift,
    LocationOption,
    WeeklySlotOption,
} from "./ShiftEditorModal";
import {
    addVolunteerToShift,
    removeAssignment,
    deleteShift,
    getAllVolunteersForManual,
} from "@/app/actions/manualShiftOps";
import { formatDayName, formatLongDate, getMonthRange } from "@/utils/dates";
import {
    Calendar,
    CalendarPlus,
    RefreshCw,
    Trash2,
    X,
    UserPlus,
    MapPin,
    Search,
    FileText,
    Pencil,
} from "lucide-react";

const PDFDownloadLink = dynamic(
    () => import("@react-pdf/renderer").then((mod) => mod.PDFDownloadLink),
    { ssr: false, loading: () => <p className="text-sm text-gray-500">Cargando PDF...</p> }
);

// Tipos
type VolunteerSimple = { id: string; full_name: string; role: string; group_id: string | null };
type Shift = {
    id: string;
    date: string;
    start_time: string;
    end_time: string;
    location_id: string;
    locations: { name: string; color: string } | null;
    shift_assignments: {
        id: number;
        volunteer: VolunteerSimple;
        is_captain: boolean;
    }[];
};

export default function RosterManager() {
    const supabase = useMemo(() => createClient(), []);
    const [month, setMonth] = useState(new Date().getMonth() + 1);
    const [year, setYear] = useState(new Date().getFullYear());
    const [shifts, setShifts] = useState<Shift[]>([]);
    const [allVolunteersList, setAllVolunteersList] = useState<VolunteerSimple[]>([]);
    const [locationsList, setLocationsList] = useState<LocationOption[]>([]);
    const [weeklySlotsList, setWeeklySlotsList] = useState<WeeklySlotOption[]>([]);
    const [loading, setLoading] = useState(false);
    const [generating, setGenerating] = useState(false);

    // Estado Filtro
    const [filterId, setFilterId] = useState("");

    // Estado Modal Asignación Manual
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
    const [candidates, setCandidates] = useState<VolunteerSimple[]>([]);
    const [selectedCandidateId, setSelectedCandidateId] = useState("");

    // Estado Modal de Seguridad para Regenerar
    const [isSafetyModalOpen, setIsSafetyModalOpen] = useState(false);

    // Estado Modal Crear/Editar Turno Alternativo
    const [isShiftEditorOpen, setIsShiftEditorOpen] = useState(false);
    const [editingShift, setEditingShift] = useState<EditableShift | null>(null);
    const [editorSessionKey, setEditorSessionKey] = useState(0);

    const fetchShifts = useCallback(async () => {
        setLoading(true);
        const { startStr, endStr } = getMonthRange(month, year);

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

        setShifts((data as unknown as Shift[]) || []);
        setLoading(false);
    }, [supabase, month, year]);

    // 1. CARGA INICIAL (turnos, voluntarios, ubicaciones y horarios base)
    useEffect(() => {
        let active = true;
        const { startStr, endStr } = getMonthRange(month, year);

        supabase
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
            .order('start_time')
            .then(({ data }) => {
                if (!active) return;
                setShifts((data as unknown as Shift[]) || []);
                setLoading(false);
            });

        supabase
            .from('volunteers')
            .select('id, full_name, role, group_id')
            .order('full_name')
            .then(({ data }) => {
                if (!active) return;
                if (data) setAllVolunteersList(data);
            });

        supabase
            .from('locations')
            .select('id, name, color')
            .order('created_at')
            .then(({ data }) => {
                if (!active) return;
                if (data) setLocationsList(data);
            });

        supabase
            .from('weekly_slots')
            .select('id, day_of_week, start_time, end_time, location_id')
            .order('start_time')
            .then(({ data }) => {
                if (!active) return;
                if (data) setWeeklySlotsList(data);
            });

        return () => { active = false; };
    }, [supabase, month, year]);

    const totalAssignmentsCount = useMemo(
        () => shifts.reduce((sum, s) => sum + s.shift_assignments.length, 0),
        [shifts]
    );

    const handleDownloadBackup = () => {
        const backupPayload = {
            exported_at: new Date().toISOString(),
            month,
            year,
            shifts_count: shifts.length,
            assignments_count: totalAssignmentsCount,
            shifts,
        };
        const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: "application/json" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `respaldo_cuadrante_${String(month).padStart(2, "0")}_${year}.json`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    };

    const handleConfirmGenerate = async () => {
        setGenerating(true);
        const res = await generateRoster(month, year, {
            confirmOverwrite: shifts.length > 0,
        });
        setGenerating(false);

        if (res.success) {
            setIsSafetyModalOpen(false);
            alert(res.msg);
            fetchShifts();
        } else {
            alert("Error: " + res.msg);
            if (res.code === "CONFIRM_REQUIRED") {
                fetchShifts();
            }
        }
    };

    const openCreateShiftModal = () => {
        setEditingShift(null);
        setEditorSessionKey(prev => prev + 1);
        setIsShiftEditorOpen(true);
    };

    const openEditShiftModal = (shift: Shift) => {
        setEditingShift({
            id: shift.id,
            date: shift.date,
            start_time: shift.start_time,
            end_time: shift.end_time,
            location_id: shift.location_id,
        });
        setEditorSessionKey(prev => prev + 1);
        setIsShiftEditorOpen(true);
    };

    const handleShiftSaved = () => {
        setIsShiftEditorOpen(false);
        setEditingShift(null);
        fetchShifts();
    };

    const handleDeleteShift = async (id: string) => {
        if (!confirm("¿Borrar este turno completo?")) return;
        const res = await deleteShift(id);
        if (!res.success) return alert("Error: " + res.msg);
        fetchShifts();
    };

    const handleRemoveAssignment = async (id: number) => {
        if (!confirm("¿Quitar voluntario?")) return;
        const res = await removeAssignment(id);
        if (!res.success) return alert("Error: " + res.msg);
        fetchShifts();
    };

    const openAddModal = async (shiftId: string) => {
        setSelectedShiftId(shiftId);
        setSelectedCandidateId("");
        setIsModalOpen(true);
        setCandidates([]);
        const res = await getAllVolunteersForManual(shiftId);
        if (!res.success) {
            alert("Error: " + res.msg);
            setIsModalOpen(false);
            return;
        }
        setCandidates(res.data);
    };

    const handleAddVolunteer = async () => {
        if (!selectedShiftId || !selectedCandidateId) return;
        const res = await addVolunteerToShift(selectedShiftId, selectedCandidateId);
        if (!res.success) return alert("Error: " + res.msg);
        setIsModalOpen(false);
        setSelectedCandidateId("");
        fetchShifts();
    };

    // --- LÓGICA DE FILTRADO VISUAL ---
    const displayedShifts = filterId
        ? shifts.filter(s => s.shift_assignments.some(a => a.volunteer?.id === filterId))
        : shifts;

    // Agrupación por días
    const groupedShifts = displayedShifts.reduce((acc, shift) => {
        if (!acc[shift.date]) acc[shift.date] = [];
        acc[shift.date].push(shift);
        return acc;
    }, {} as Record<string, Shift[]>);

    return (
        <div className="space-y-6">
            {/* Controles Superiores */}
            <div className="bg-white p-4 rounded-lg shadow space-y-4 sticky top-0 z-20 border-b">
                <div className="flex flex-wrap gap-3 items-center justify-between">
                    {/* Selector de Fecha */}
                    <div className="flex gap-2 items-center">
                        <select value={month} onChange={e => setMonth(Number(e.target.value))} className="border rounded p-2 bg-gray-50 font-medium">
                            {Array.from({ length: 12 }, (_, i) => (
                                <option key={i} value={i + 1}>{new Date(Date.UTC(2024, i, 1)).toLocaleString('es-ES', { month: 'long', timeZone: 'UTC' }).toUpperCase()}</option>
                            ))}
                        </select>
                        <input type="number" value={year} onChange={e => setYear(Number(e.target.value))} className="border rounded p-2 w-20 bg-gray-50 font-medium" />
                        <button onClick={fetchShifts} className="bg-blue-100 text-blue-700 p-2 rounded hover:bg-blue-200" title="Recargar Datos">
                            <RefreshCw size={20} />
                        </button>
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                        <button
                            type="button"
                            onClick={openCreateShiftModal}
                            className="bg-black text-white px-4 py-2 rounded hover:bg-gray-800 font-bold shadow flex gap-2 items-center text-sm"
                        >
                            <CalendarPlus size={18} />
                            Nuevo Turno
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsSafetyModalOpen(true)}
                            disabled={generating}
                            className="bg-purple-700 text-white px-4 py-2 rounded hover:bg-purple-800 font-bold shadow flex gap-2 items-center text-sm disabled:opacity-60"
                        >
                            {generating ? 'Calculando...' : '⚡ Generar Automático'}
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <PDFDownloadLink
                        document={<RosterPdfDocument month={month} year={year} shifts={shifts} />}
                        fileName={`Cuadrante_${month}_${year}.pdf`}
                    >
                        {({ loading: pdfLoading }) => (
                            <button
                                disabled={pdfLoading || shifts.length === 0}
                                className={`flex items-center gap-2 px-4 py-2 rounded font-bold shadow transition text-sm ${pdfLoading || shifts.length === 0
                                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                                    : 'bg-red-600 text-white hover:bg-red-700'
                                    }`}
                            >
                                <FileText size={18} />
                                {pdfLoading ? 'Generando PDF...' : 'Descargar PDF'}
                            </button>
                        )}
                    </PDFDownloadLink>

                    <span className="text-xs text-gray-500">
                        {shifts.length} turnos · {totalAssignmentsCount} asignaciones
                    </span>
                </div>

                {/* --- FILTRO POR VOLUNTARIO --- */}
                <div className="flex items-center gap-2 bg-gray-50 p-2 rounded border">
                    <Search size={18} className="text-gray-400" />
                    <span className="text-sm font-bold text-gray-600">Filtrar por Voluntario:</span>
                    <select
                        value={filterId}
                        onChange={e => setFilterId(e.target.value)}
                        className="border-none bg-transparent focus:ring-0 text-sm w-full md:w-64"
                    >
                        <option value="">-- Ver Todos --</option>
                        {allVolunteersList.map(v => (
                            <option key={v.id} value={v.id}>
                                {v.full_name} ({v.role})
                            </option>
                        ))}
                    </select>
                    {filterId && (
                        <button onClick={() => setFilterId("")} className="text-xs text-red-500 hover:underline">
                            Borrar Filtro
                        </button>
                    )}
                </div>
            </div>

            {/* Listado de Turnos */}
            <div className="space-y-8 pb-20">
                {loading && <p className="text-center text-gray-500 py-10">Cargando turnos...</p>}

                {!loading && Object.keys(groupedShifts).length === 0 && (
                    <div className="text-center py-10 text-gray-500">
                        {filterId ? "Este voluntario no tiene turnos asignados este mes." : "No hay turnos generados."}
                    </div>
                )}

                {Object.keys(groupedShifts).map(dateKey => {
                    const dayName = formatDayName(dateKey);
                    const formattedDate = formatLongDate(dateKey);

                    return (
                        <div key={dateKey}>
                            <h3 className="text-xl font-bold text-gray-800 mb-3 capitalize flex items-center gap-2 border-b pb-1 mt-6">
                                <span className="text-purple-600">{dayName}</span>
                                <span className="text-gray-400 text-base font-normal">{formattedDate}</span>
                            </h3>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {groupedShifts[dateKey].map(shift => (
                                    <div key={shift.id} className="bg-white border rounded-lg shadow-sm overflow-hidden relative group/card hover:shadow-md transition">
                                        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover/card:opacity-100 transition z-10">
                                            <button
                                                type="button"
                                                onClick={() => openEditShiftModal(shift)}
                                                className="bg-white text-blue-500 p-1 rounded-full shadow hover:bg-blue-50"
                                                title="Editar fecha, hora o ubicación"
                                            >
                                                <Pencil size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteShift(shift.id)}
                                                className="bg-white text-red-400 p-1 rounded-full shadow hover:bg-red-50"
                                                title="Eliminar Turno"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>

                                        <div className="p-3 bg-gray-50 border-b pr-16">
                                            <div className="flex items-center gap-2 text-gray-700 font-bold">
                                                <Calendar size={16} />
                                                {shift.start_time.slice(0, 5)} - {shift.end_time.slice(0, 5)}
                                            </div>
                                            {shift.locations && (
                                                <div className="flex items-center gap-1 text-xs mt-1" style={{ color: shift.locations.color }}>
                                                    <MapPin size={12} /> {shift.locations.name}
                                                </div>
                                            )}
                                        </div>

                                        <div className="p-3 space-y-2">
                                            {shift.shift_assignments.length === 0 && <p className="text-xs text-red-500 font-bold">⚠ Turno Vacío</p>}

                                            {shift.shift_assignments.map(assign => (
                                                <div key={assign.id} className={`flex justify-between items-center text-sm p-1 rounded ${assign.volunteer?.id === filterId ? 'bg-yellow-100 ring-1 ring-yellow-300' : ''} group/item`}>
                                                    <div className="flex items-center gap-2">
                                                        <div className={`w-2 h-2 rounded-full ${assign.is_captain ? 'bg-purple-600' : 'bg-green-500'}`}></div>
                                                        <span className={assign.is_captain ? 'font-bold text-gray-800' : 'text-gray-600'}>
                                                            {assign.volunteer?.full_name}
                                                        </span>
                                                    </div>
                                                    <button onClick={() => handleRemoveAssignment(assign.id)} className="text-gray-300 hover:text-red-500 opacity-100 md:opacity-0 md:group-hover/item:opacity-100 transition"><X size={14} /></button>
                                                </div>
                                            ))}

                                            <button
                                                onClick={() => openAddModal(shift.id)}
                                                className="w-full mt-2 border border-dashed border-gray-300 text-gray-400 text-xs py-1 rounded hover:bg-gray-50 hover:text-blue-600 flex justify-center items-center gap-1"
                                            >
                                                <UserPlus size={12} /> Modificar Manualmente
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* MODAL DE SEGURIDAD PARA GENERAR AUTOMÁTICO */}
            <GenerateSafetyModal
                key={`safety-${month}-${year}-${shifts.length}-${isSafetyModalOpen ? 1 : 0}`}
                isOpen={isSafetyModalOpen}
                onClose={() => setIsSafetyModalOpen(false)}
                onConfirm={handleConfirmGenerate}
                onDownloadBackup={handleDownloadBackup}
                generating={generating}
                month={month}
                year={year}
                shiftsCount={shifts.length}
                assignmentsCount={totalAssignmentsCount}
            />

            {/* MODAL CREAR / EDITAR TURNO ALTERNATIVO */}
            <ShiftEditorModal
                key={`shift-editor-${editorSessionKey}`}
                isOpen={isShiftEditorOpen}
                onClose={() => {
                    setIsShiftEditorOpen(false);
                    setEditingShift(null);
                }}
                onSaved={handleShiftSaved}
                month={month}
                year={year}
                locations={locationsList}
                weeklySlots={weeklySlotsList}
                volunteers={allVolunteersList}
                existingShifts={shifts}
                editingShift={editingShift}
            />

            {/* MODAL MANUAL - MUESTRA TODOS */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-lg p-6 w-full max-w-md shadow-xl animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="font-bold text-lg">Asignación Manual</h3>
                            <button onClick={() => setIsModalOpen(false)}><X size={20} className="text-gray-400 hover:text-black" /></button>
                        </div>

                        <p className="text-sm text-gray-500 mb-4 bg-yellow-50 p-2 rounded border border-yellow-200">
                            ⚠ <b>Atención:</b> Este listado muestra a <u>todos</u> los voluntarios, ignorando su disponibilidad o reglas. Úsalo con cuidado.
                        </p>

                        <div className="space-y-4">
                            <select
                                className="w-full border p-2 rounded max-h-60"
                                value={selectedCandidateId}
                                onChange={e => setSelectedCandidateId(e.target.value)}
                            >
                                <option value="">Selecciona un voluntario...</option>
                                {candidates.map(c => (
                                    <option key={c.id} value={c.id}>
                                        {c.full_name} ({c.role})
                                    </option>
                                ))}
                            </select>

                            <div className="flex gap-2 justify-end pt-2">
                                <button onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded">Cancelar</button>
                                <button
                                    onClick={handleAddVolunteer}
                                    disabled={!selectedCandidateId}
                                    className="px-4 py-2 bg-black text-white rounded hover:bg-gray-800 disabled:opacity-50"
                                >
                                    Guardar Asignación
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
