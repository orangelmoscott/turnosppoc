"use client"
import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, MapPin } from "lucide-react";

type Location = { id: string; name: string; color: string };

export default function LocationsManager() {
    const supabase = createClient();
    const [locations, setLocations] = useState<Location[]>([]);
    const [name, setName] = useState("");
    const [color, setColor] = useState("#2563eb"); // Azul por defecto

    const fetchLocations = async () => {
        const { data } = await supabase.from('locations').select('*').order('created_at');
        if (data) setLocations(data);
    };

    useEffect(() => { fetchLocations(); }, []);

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name) return;

        const { error } = await supabase.from('locations').insert({ name, color });
        if (!error) {
            setName("");
            fetchLocations();
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("¿Borrar ubicación? (Se desvinculará de los turnos existentes)")) return;
        await supabase.from('locations').delete().eq('id', id);
        fetchLocations();
    };

    return (
        <div className="grid md:grid-cols-2 gap-8">
            {/* Formulario */}
            <div className="bg-gray-50 p-6 rounded-lg border h-fit">
                <h3 className="font-bold mb-4 text-lg">Nueva Ubicación</h3>
                <form onSubmit={handleCreate} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium">Nombre del Lugar</label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            className="w-full border p-2 rounded"
                            placeholder="Ej: Mercado Maravillas"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium">Color (Etiqueta)</label>
                        <div className="flex gap-2 items-center">
                            <input
                                type="color"
                                value={color}
                                onChange={e => setColor(e.target.value)}
                                className="h-10 w-20 p-1 border rounded cursor-pointer"
                            />
                            <span className="text-sm text-gray-500">{color}</span>
                        </div>
                    </div>
                    <button type="submit" className="w-full bg-black text-white py-2 rounded font-medium hover:bg-gray-800">
                        Guardar Ubicación
                    </button>
                </form>
            </div>

            {/* Lista */}
            <div>
                <h3 className="font-bold mb-4 text-lg">Ubicaciones Existentes</h3>
                <div className="space-y-3">
                    {locations.map(loc => (
                        <div key={loc.id} className="flex justify-between items-center bg-white p-3 border rounded shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: loc.color }}></div>
                                <span className="font-medium text-gray-700">{loc.name}</span>
                            </div>
                            <button onClick={() => handleDelete(loc.id)} className="text-red-500 hover:bg-red-50 p-2 rounded">
                                <Trash2 size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}