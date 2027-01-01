"use client"
import { useState, useEffect, useCallback, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Clock, MapPin, Pencil, X } from "lucide-react";

type Slot = {
    id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    location_id: string;
    locations?: { name: string; color: string } | null;
};

type Location = { id: string; name: string };

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export default function WeeklySlotsManager() {
    const supabase = useMemo(() => createClient(), []);
    const [slots, setSlots] = useState<Slot[]>([]);
    const [locations, setLocations] = useState<Location[]>([]);
    const [loading, setLoading] = useState(true);

    // Form states
    const [day, setDay] = useState("Lunes");
    const [start, setStart] = useState("18:40");
    const [end, setEnd] = useState("20:40");
    const [selectedLoc, setSelectedLoc] = useState("");
    const [editingId, setEditingId] = useState<string | null>(null);

    const fetchData = useCallback(async () => {
        const [{ data: locData, error: locError }, { data: slotData, error: slotError }] =
            await Promise.all([
                supabase.from('locations').select('id, name').order('created_at'),
                supabase.from('weekly_slots').select('*, locations(name, color)').order('day_of_week'),
            ]);

        if (locError || slotError) {
            alert("Error cargando datos: " + (locError?.message || slotError?.message));
        }

        if (locData) {
            setLocations(locData);
            if (locData.length > 0) {
                setSelectedLoc(prev => prev || locData[0].id);
            }
        }

        if (slotData) {
            const sorted = (slotData as unknown as Slot[]).sort((a, b) => {
                const dayDiff = DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);
                if (dayDiff !== 0) return dayDiff;
                return a.start_time.localeCompare(b.start_time);
            });
            setSlots(sorted);
        }
        setLoading(false);
    }, [supabase]);

    useEffect(() => {
        let active = true;
        Promise.all([
            supabase.from('locations').select('id, name').order('created_at'),
            supabase.from('weekly_slots').select('*, locations(name, color)').order('day_of_week'),
        ]).then(([{ data: locData, error: locError }, { data: slotData, error: slotError }]) => {
            if (!active) return;
            if (locError || slotError) {
                alert("Error cargando datos: " + (locError?.message || slotError?.message));
            }
            if (locData) {
                setLocations(locData);
                if (locData.length > 0) {
                    setSelectedLoc(prev => prev || locData[0].id);
                }
            }
            if (slotData) {
                const sorted = (slotData as unknown as Slot[]).sort((a, b) => {
                    const dayDiff = DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week);
                    if (dayDiff !== 0) return dayDiff;
                    return a.start_time.localeCompare(b.start_time);
                });
                setSlots(sorted);
            }
            setLoading(false);
        });
        return () => { active = false; };
    }, [supabase]);

    const resetForm = () => {
        setEditingId(null);
        setDay("Lunes");
        setStart("18:40");
        setEnd("20:40");
        setSelectedLoc(locations[0]?.id || "");
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedLoc) return alert("Debes crear y seleccionar una ubicación primero");

        const payload = {
            day_of_week: day,
            start_time: start,
            end_time: end,
            location_id: selectedLoc,
        };

        if (editingId) {
            const { error } = await supabase
                .from('weekly_slots')
                .update(payload)
                .eq('id', editingId);

            if (error) {
                alert("Error actualizando horario: " + error.message);
                return;
            }
        } else {
            const { error } = await supabase.from('weekly_slots').insert(payload);
            if (error) {
                alert("Error creando horario: " + error.message);
                return;
            }
        }

        resetForm();
        fetchData();
    };

    const handleEditClick = (slot: Slot) => {
        setEditingId(slot.id);
        setDay(slot.day_of_week);
        setStart(slot.start_time.slice(0, 5));
        setEnd(slot.end_time.slice(0, 5));
        setSelectedLoc(slot.location_id);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("¿Borrar este horario base?")) return;
        const { error } = await supabase.from('weekly_slots').delete().eq('id', id);
        if (error) {
            alert("Error borrando horario: " + error.message);
            return;
        }
        if (editingId === id) resetForm();
        fetchData();
    };

    return (
        <div className="grid md:grid-cols-2 gap-8">
            {/* Formulario */}
            <div className={`p-6 rounded-lg border h-fit transition-colors ${editingId ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50'}`}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-lg">
                        {editingId ? 'Editar Horario Base' : 'Definir Nuevo Horario Base'}
                    </h3>
                    {editingId && (
                        <button
                            type="button"
                            onClick={resetForm}
                            className="text-xs text-yellow-800 underline flex items-center gap-1"
                        >
                            <X size={14} /> Cancelar
                        </button>
                    )}
                </div>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium">Día</label>
                        <select value={day} onChange={e => setDay(e.target.value)} className="w-full border p-2 rounded bg-white">
                            {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium">Ubicación</label>
                        <select value={selectedLoc} onChange={e => setSelectedLoc(e.target.value)} className="w-full border p-2 rounded bg-white">
                            {locations.length === 0 && <option value="">Crea una ubicación primero...</option>}
                            {locations.map(loc => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium">Inicio</label>
                            <input type="time" value={start} onChange={e => setStart(e.target.value)} className="w-full border p-2 rounded bg-white" required />
                        </div>
                        <div>
                            <label className="block text-sm font-medium">Fin</label>
                            <input type="time" value={end} onChange={e => setEnd(e.target.value)} className="w-full border p-2 rounded bg-white" required />
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className={`flex-1 text-white py-2 rounded font-medium transition ${editingId ? 'bg-yellow-600 hover:bg-yellow-700' : 'bg-black hover:bg-gray-800'}`}
                        >
                            {editingId ? 'Actualizar Horario' : 'Agregar Horario'}
                        </button>
                        {editingId && (
                            <button
                                type="button"
                                onClick={resetForm}
                                className="px-4 py-2 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                            >
                                Cancelar
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* Lista */}
            <div>
                <h3 className="font-bold mb-4 text-lg">Horarios Configurados</h3>
                {loading ? <p>Cargando...</p> : (
                    <div className="space-y-3">
                        {slots.map(slot => (
                            <div
                                key={slot.id}
                                className={`flex justify-between items-center bg-white p-3 border rounded shadow-sm ${editingId === slot.id ? 'ring-2 ring-yellow-300 border-yellow-400' : ''}`}
                            >
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold bg-gray-100 px-2 py-0.5 rounded text-sm w-24 text-center">
                                            {slot.day_of_week}
                                        </span>
                                        {slot.locations && (
                                            <span
                                                className="text-xs px-2 py-0.5 rounded text-white flex items-center gap-1"
                                                style={{ backgroundColor: slot.locations.color || '#999' }}
                                            >
                                                <MapPin size={10} /> {slot.locations.name}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center text-gray-600 gap-1 text-sm pl-1">
                                        <Clock size={14} />
                                        {slot.start_time.slice(0, 5)} - {slot.end_time.slice(0, 5)}
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button
                                        onClick={() => handleEditClick(slot)}
                                        className="text-blue-500 hover:bg-blue-50 p-2 rounded"
                                        title="Editar horario"
                                    >
                                        <Pencil size={18} />
                                    </button>
                                    <button
                                        onClick={() => handleDelete(slot.id)}
                                        className="text-red-500 hover:bg-red-50 p-2 rounded"
                                        title="Eliminar horario"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
