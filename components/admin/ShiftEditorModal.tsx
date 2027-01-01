"use client"
import { useState, useEffect, useMemo } from "react";
import { AlertTriangle, CalendarPlus, Pencil, Search, X } from "lucide-react";
import { createManualShift, updateManualShift } from "@/app/actions/manualShiftOps";

export type LocationOption = { id: string; name: string; color: string };
export type WeeklySlotOption = {
    id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    location_id: string;
};
export type VolunteerOption = {
    id: string;
    full_name: string;
    role: string;
    group_id: string | null;
};
export type EditableShift = {
    id: string;
    date: string;
    start_time: string;
    end_time: string;
    location_id: string;
};
type ExistingShiftLite = {
    id: string;
    date: string;
    shift_assignments: { volunteer: { id: string } }[];
};

interface Props {
    isOpen: boolean;
    onClose: () => void;
    onSaved: () => void;
    month: number;
    year: number;
    locations: LocationOption[];
    weeklySlots: WeeklySlotOption[];
    volunteers: VolunteerOption[];
    existingShifts: ExistingShiftLite[];
    editingShift: EditableShift | null;
}

export default function ShiftEditorModal({
    isOpen,
    onClose,
    onSaved,
    month,
    year,
    locations,
    weeklySlots,
    volunteers,
    existingShifts,
    editingShift,
}: Props) {
    const defaultDate = `${year}-${String(month).padStart(2, "0")}-01`;

    const [date, setDate] = useState(editingShift?.date || defaultDate);
    const [startTime, setStartTime] = useState(editingShift ? editingShift.start_time.slice(0, 5) : "18:40");
    const [endTime, setEndTime] = useState(editingShift ? editingShift.end_time.slice(0, 5) : "20:40");
    const [locationId, setLocationId] = useState(editingShift?.location_id || locations[0]?.id || "");
    const [selectedVolunteerIds, setSelectedVolunteerIds] = useState<string[]>([]);
    const [volSearch, setVolSearch] = useState("");
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [duplicateWarning, setDuplicateWarning] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !saving) onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, saving, onClose]);

    const busyVolunteerIdsOnDate = useMemo(() => {
        const set = new Set<string>();
        existingShifts.forEach(s => {
            if (s.date === date && s.id !== editingShift?.id) {
                s.shift_assignments.forEach(a => {
                    if (a.volunteer?.id) set.add(a.volunteer.id);
                });
            }
        });
        return set;
    }, [existingShifts, date, editingShift?.id]);

    const filteredVolunteers = useMemo(() => {
        const q = volSearch.trim().toLowerCase();
        if (!q) return volunteers;
        return volunteers.filter(v =>
            v.full_name.toLowerCase().includes(q) ||
            v.role.toLowerCase().includes(q) ||
            (v.group_id || "").toLowerCase().includes(q)
        );
    }, [volunteers, volSearch]);

    if (!isOpen) return null;

    const isEditing = Boolean(editingShift);

    const handleTemplateSelect = (slotId: string) => {
        const slot = weeklySlots.find(s => s.id === slotId);
        if (!slot) return;
        setStartTime(slot.start_time.slice(0, 5));
        setEndTime(slot.end_time.slice(0, 5));
        setLocationId(slot.location_id);
        setDuplicateWarning(null);
        setErrorMsg(null);
    };

    const toggleVolunteer = (volId: string) => {
        setSelectedVolunteerIds(prev =>
            prev.includes(volId) ? prev.filter(id => id !== volId) : [...prev, volId]
        );
    };

    const submitShift = async (allowDuplicate: boolean) => {
        setErrorMsg(null);
        if (!date || !startTime || !endTime || !locationId) {
            setErrorMsg("Completa fecha, horas y ubicación.");
            return;
        }
        if (endTime <= startTime) {
            setErrorMsg("La hora de fin debe ser posterior a la hora de inicio.");
            return;
        }

        setSaving(true);
        const res = editingShift
            ? await updateManualShift({
                shift_id: editingShift.id,
                date,
                start_time: startTime,
                end_time: endTime,
                location_id: locationId,
                allowDuplicate,
            })
            : await createManualShift({
                date,
                start_time: startTime,
                end_time: endTime,
                location_id: locationId,
                volunteer_ids: selectedVolunteerIds,
                allowDuplicate,
            });
        setSaving(false);

        if (!res.success) {
            if (res.code === "DUPLICATE_SHIFT") {
                setDuplicateWarning(res.msg || "Ya existe un turno similar.");
                return;
            }
            setErrorMsg(res.msg || "No se pudo guardar el turno.");
            return;
        }

        setDuplicateWarning(null);
        onSaved();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitShift(false);
    };

    return (
        <div
            className="fixed inset-0 bg-black/50 flex items-start sm:items-center justify-center z-50 p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shift-editor-title"
        >
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto border">
                <div className={`px-6 py-4 flex items-center justify-between border-b ${isEditing ? "bg-yellow-50 border-yellow-200" : "bg-gray-50"}`}>
                    <div className="flex items-center gap-2">
                        {isEditing ? <Pencil size={18} className="text-yellow-700" /> : <CalendarPlus size={20} className="text-blue-600" />}
                        <h3 id="shift-editor-title" className="font-bold text-lg text-gray-900">
                            {isEditing ? "Editar Turno" : "Nuevo Turno Alternativo"}
                        </h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        className="text-gray-400 hover:text-black disabled:opacity-50"
                        aria-label="Cerrar modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    {!isEditing && weeklySlots.length > 0 && (
                        <div>
                            <label className="block text-xs font-semibold uppercase text-gray-500 mb-1">
                                Plantilla rápida (opcional)
                            </label>
                            <select
                                defaultValue=""
                                onChange={(e) => handleTemplateSelect(e.target.value)}
                                className="w-full border rounded-lg p-2 text-sm bg-gray-50"
                            >
                                <option value="">Copiar hora y ubicación de un horario base...</option>
                                {weeklySlots.map(slot => {
                                    const locName = locations.find(l => l.id === slot.location_id)?.name || "Ubicación";
                                    return (
                                        <option key={slot.id} value={slot.id}>
                                            {slot.day_of_week} · {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)} ({locName})
                                        </option>
                                    );
                                })}
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => {
                                    setDate(e.target.value);
                                    setDuplicateWarning(null);
                                }}
                                required
                                className="w-full border rounded-lg p-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Ubicación</label>
                            <select
                                value={locationId}
                                onChange={(e) => {
                                    setLocationId(e.target.value);
                                    setDuplicateWarning(null);
                                }}
                                required
                                className="w-full border rounded-lg p-2 text-sm bg-white"
                            >
                                {locations.length === 0 && <option value="">Crea una ubicación primero...</option>}
                                {locations.map(loc => (
                                    <option key={loc.id} value={loc.id}>{loc.name}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Hora inicio</label>
                            <input
                                type="time"
                                value={startTime}
                                onChange={(e) => {
                                    setStartTime(e.target.value);
                                    setDuplicateWarning(null);
                                }}
                                required
                                className="w-full border rounded-lg p-2 text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Hora fin</label>
                            <input
                                type="time"
                                value={endTime}
                                onChange={(e) => setEndTime(e.target.value)}
                                required
                                className="w-full border rounded-lg p-2 text-sm"
                            />
                        </div>
                    </div>

                    {!isEditing && (
                        <div className="border-t pt-4 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-sm font-semibold text-gray-700">
                                    Asignar participantes (opcional)
                                </label>
                                <span className="text-xs text-gray-500">
                                    {selectedVolunteerIds.length} seleccionados
                                </span>
                            </div>

                            <div className="flex items-center gap-2 bg-gray-50 border rounded-lg px-2.5 py-1.5">
                                <Search size={15} className="text-gray-400" />
                                <input
                                    type="text"
                                    value={volSearch}
                                    onChange={(e) => setVolSearch(e.target.value)}
                                    placeholder="Buscar voluntario..."
                                    className="bg-transparent border-none outline-none text-xs w-full"
                                />
                            </div>

                            <div className="max-h-44 overflow-y-auto border rounded-lg divide-y bg-white">
                                {filteredVolunteers.length === 0 ? (
                                    <p className="text-xs text-gray-400 text-center py-4">Sin resultados</p>
                                ) : (
                                    filteredVolunteers.map(v => {
                                        const checked = selectedVolunteerIds.includes(v.id);
                                        const busyToday = busyVolunteerIdsOnDate.has(v.id);
                                        return (
                                            <label
                                                key={v.id}
                                                className={`flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-gray-50 ${checked ? "bg-blue-50" : ""}`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleVolunteer(v.id)}
                                                    className="rounded"
                                                />
                                                <span className="font-medium text-gray-800 flex-1 truncate">
                                                    {v.full_name}
                                                </span>
                                                {busyToday && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                                                        Ya tiene turno
                                                    </span>
                                                )}
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${v.role === "Capitan" ? "bg-purple-100 text-purple-700" : "bg-green-100 text-green-700"}`}>
                                                    {v.role === "Capitan" ? "CAP" : "VOL"}
                                                </span>
                                            </label>
                                        );
                                    })
                                )}
                            </div>

                            <p className="text-[11px] text-gray-500">
                                Este turno se guarda en el cuadrante del mes y aparecerá automáticamente en la vista pública, PDF, calendario <code>.ics</code> y n8n.
                            </p>
                        </div>
                    )}

                    {isEditing && (
                        <p className="text-xs text-gray-500 bg-gray-50 border rounded-lg p-3">
                            Al editar fecha, hora o ubicación se conservan los voluntarios ya asignados a este turno.
                        </p>
                    )}

                    {errorMsg && (
                        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
                            {errorMsg}
                        </div>
                    )}

                    {duplicateWarning && (
                        <div className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-lg p-3 space-y-2">
                            <div className="flex items-start gap-2">
                                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                                <p>{duplicateWarning}</p>
                            </div>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => submitShift(true)}
                                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded font-bold text-xs disabled:opacity-50"
                            >
                                Guardar de todos modos
                            </button>
                        </div>
                    )}

                    <div className="flex justify-end gap-2 pt-3 border-t">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={saving || locations.length === 0}
                            className={`px-4 py-2 rounded-lg text-white text-sm font-bold transition disabled:opacity-50 ${isEditing
                                ? "bg-yellow-600 hover:bg-yellow-700"
                                : "bg-black hover:bg-gray-800"
                                }`}
                        >
                            {saving ? "Guardando..." : isEditing ? "Guardar cambios" : "Crear turno alternativo"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
