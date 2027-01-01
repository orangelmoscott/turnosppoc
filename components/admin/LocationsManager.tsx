"use client"
import { useState, useEffect, useCallback, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { Trash2, Pencil, X } from "lucide-react";

type Location = { id: string; name: string; color: string };

export default function LocationsManager() {
    const supabase = useMemo(() => createClient(), []);
    const [locations, setLocations] = useState<Location[]>([]);
    const [name, setName] = useState("");
    const [color, setColor] = useState("#2563eb");
    const [editingId, setEditingId] = useState<string | null>(null);

    const fetchLocations = useCallback(async () => {
        const { data, error } = await supabase.from('locations').select('*').order('created_at');
        if (error) {
            alert("Error cargando ubicaciones: " + error.message);
            return;
        }
        if (data) setLocations(data);
    }, [supabase]);

    useEffect(() => {
        let active = true;
        supabase.from('locations').select('*').order('created_at').then(({ data, error }) => {
            if (!active) return;
            if (error) {
                alert("Error cargando ubicaciones: " + error.message);
                return;
            }
            if (data) setLocations(data);
        });
        return () => { active = false; };
    }, [supabase]);

    const resetForm = () => {
        setEditingId(null);
        setName("");
        setColor("#2563eb");
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedName = name.trim();
        if (!trimmedName) return alert("Introduce un nombre para la ubicación");

        if (editingId) {
            const { error } = await supabase
                .from('locations')
                .update({ name: trimmedName, color })
                .eq('id', editingId);

            if (error) {
                alert("Error actualizando ubicación: " + error.message);
                return;
            }
        } else {
            const { error } = await supabase.from('locations').insert({ name: trimmedName, color });
            if (error) {
                alert("Error creando ubicación: " + error.message);
                return;
            }
        }

        resetForm();
        fetchLocations();
    };

    const handleEditClick = (loc: Location) => {
        setEditingId(loc.id);
        setName(loc.name);
        setColor(loc.color || "#2563eb");
    };

    const handleDelete = async (id: string) => {
        if (!confirm("¿Borrar ubicación? (Se desvinculará de los turnos existentes)")) return;
        const { error } = await supabase.from('locations').delete().eq('id', id);
        if (error) {
            alert("Error borrando ubicación: " + error.message);
            return;
        }
        if (editingId === id) resetForm();
        fetchLocations();
    };

    return (
        <div className="grid md:grid-cols-2 gap-8">
            {/* Formulario */}
            <div className={`p-6 rounded-lg border h-fit transition-colors ${editingId ? 'bg-yellow-50 border-yellow-300' : 'bg-gray-50'}`}>
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-lg">
                        {editingId ? 'Editar Ubicación' : 'Nueva Ubicación'}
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
                        <label className="block text-sm font-medium">Nombre del Lugar</label>
                        <input
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            className="w-full border p-2 rounded bg-white"
                            placeholder="Ej: Mercado Maravillas"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium">Color (Etiqueta)</label>
                        <div className="flex gap-2 items-center">
                            <input
                                type="color"
                                value={color}
                                onChange={e => setColor(e.target.value)}
                                className="h-10 w-20 p-1 border rounded cursor-pointer bg-white"
                            />
                            <span className="text-sm text-gray-500">{color}</span>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className={`flex-1 text-white py-2 rounded font-medium transition ${editingId ? 'bg-yellow-600 hover:bg-yellow-700' : 'bg-black hover:bg-gray-800'}`}
                        >
                            {editingId ? 'Actualizar Ubicación' : 'Guardar Ubicación'}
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
                <h3 className="font-bold mb-4 text-lg">Ubicaciones Existentes</h3>
                <div className="space-y-3">
                    {locations.map(loc => (
                        <div
                            key={loc.id}
                            className={`flex justify-between items-center bg-white p-3 border rounded shadow-sm ${editingId === loc.id ? 'ring-2 ring-yellow-300 border-yellow-400' : ''}`}
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: loc.color }}></div>
                                <span className="font-medium text-gray-700">{loc.name}</span>
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    onClick={() => handleEditClick(loc)}
                                    className="text-blue-500 hover:bg-blue-50 p-2 rounded"
                                    title="Editar ubicación"
                                >
                                    <Pencil size={18} />
                                </button>
                                <button
                                    onClick={() => handleDelete(loc.id)}
                                    className="text-red-500 hover:bg-red-50 p-2 rounded"
                                    title="Eliminar ubicación"
                                >
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
