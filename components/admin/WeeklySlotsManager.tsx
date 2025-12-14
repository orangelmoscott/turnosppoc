"use client"
import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Clock, MapPin } from "lucide-react";

// Tipos actualizados
type Slot = {
    id: string;
    day_of_week: string;
    start_time: string;
    end_time: string;
    location_id: string;
    locations?: { name: string, color: string }; // Relación traída por Supabase
};

type Location = { id: string; name: string };

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export default function WeeklySlotsManager() {
    const supabase = createClient();
    const [slots, setSlots] = useState<Slot[]>([]);
    const [locations, setLocations] = useState<Location[]>([]); // Lista para el select
    const [loading, setLoading] = useState(true);

    // Form states
    const [day, setDay] = useState("Lunes");
    const [start, setStart] = useState("18:40");
    const [end, setEnd] = useState("20:40");
    const [selectedLoc, setSelectedLoc] = useState(""); // Estado para el select

    // 1. Cargar Slots Y Ubicaciones
    const fetchData = async () => {
        // Cargar ubicaciones para el select
        const { data: locData } = await supabase.from('locations').select('*');
        if (locData) {
            setLocations(locData);
            if (locData.length > 0) setSelectedLoc(locData[0].id); // Seleccionar la primera por defecto
        }

        // Cargar slots con JOIN a locations
        const { data: slotData } = await supabase
            .from('weekly_slots')
            .select('*, locations(name, color)') // <--- JOIN MÁGICO
            .order('day_of_week');

        if (slotData) {
            // @ts-ignore (Supabase a veces confunde tipos array/single en joins, forzamos ignorar)
            const sorted = slotData.sort((a, b) => DAYS.indexOf(a.day_of_week) - DAYS.indexOf(b.day_of_week));
            setSlots(sorted as unknown as Slot[]);
        }
        setLoading(false);
    };

    useEffect(() => { fetchData(); }, []);

    // 2. Crear Slot con Ubicación
    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedLoc) return alert("Debes crear y seleccionar una ubicación primero");

        const { error } = await supabase.from('weekly_slots').insert({
            day_of_week: day,
            start_time: start,
            end_time: end,
            location_id: selectedLoc // <--- Guardamos la ubicación
        });

        if (error) alert("Error: " + error.message);
        else fetchData();
    };

    const handleDelete = async (id: string) => {
        if (!confirm("¿Borrar este horario base?")) return;
        await supabase.from('weekly_slots').delete().eq('id', id);
        fetchData();
    };

    return (
        <div className="grid md:grid-cols-2 gap-8">
            {/* Formulario */}
            <div className="bg-gray-50 p-6 rounded-lg border h-fit">
                <h3 className="font-bold mb-4 text-lg">Definir Nuevo Horario Base</h3>
                <form onSubmit={handleCreate} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium">Día</label>
                        <select value={day} onChange={e => setDay(e.target.value)} className="w-full border p-2 rounded">
                            {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>

                    {/* SELECTOR DE UBICACIÓN */}
                    <div>
                        <label className="block text-sm font-medium">Ubicación</label>
                        <select value={selectedLoc} onChange={e => setSelectedLoc(e.target.value)} className="w-full border p-2 rounded">
                            {locations.length === 0 && <option>Crea una ubicación primero...</option>}
                            {locations.map(loc => (
                                <option key={loc.id} value={loc.id}>{loc.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium">Inicio</label>
                            <input type="time" value={start} onChange={e => setStart(e.target.value)} className="w-full border p-2 rounded" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium">Fin</label>
                            <input type="time" value={end} onChange={e => setEnd(e.target.value)} className="w-full border p-2 rounded" />
                        </div>
                    </div>
                    <button type="submit" className="w-full bg-black text-white py-2 rounded font-medium hover:bg-gray-800">
                        Agregar Horario
                    </button>
                </form>
            </div>

            {/* Lista */}
            <div>
                <h3 className="font-bold mb-4 text-lg">Horarios Configurados</h3>
                {loading ? <p>Cargando...</p> : (
                    <div className="space-y-3">
                        {slots.map(slot => (
                            <div key={slot.id} className="flex justify-between items-center bg-white p-3 border rounded shadow-sm">
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold bg-gray-100 px-2 py-0.5 rounded text-sm w-24 text-center">
                                            {slot.day_of_week}
                                        </span>
                                        {/* Badge de Ubicación */}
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
                                <button onClick={() => handleDelete(slot.id)} className="text-red-500 hover:bg-red-50 p-2 rounded">
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}