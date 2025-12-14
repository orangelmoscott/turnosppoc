"use client"
import { useState } from "react";
import { createClient } from "@/utils/supabase/client";

export default function CreateShiftForm() {
    const supabase = createClient();
    const [date, setDate] = useState("");
    const [start, setStart] = useState("18:40");
    const [end, setEnd] = useState("20:40");
    const [loading, setLoading] = useState(false);

    const handleCreateShift = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        // Calcular día de la semana
        const dateObj = new Date(date);
        const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
        const dayName = days[dateObj.getDay()];

        const { error } = await supabase.from('shifts').insert({
            date: date,
            day_of_week: dayName,
            start_time: start,
            end_time: end,
            location: 'General'
        });

        setLoading(false);

        if (error) {
            alert("Error al crear turno: " + error.message);
        } else {
            alert("¡Turno creado exitosamente!");
            setDate(""); // Reset simple
        }
    };

    return (
        <form onSubmit={handleCreateShift} className="flex flex-col md:flex-row gap-4 items-end bg-gray-50 p-4 rounded border">
            <div className="w-full">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Fecha</label>
                <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full border p-2 rounded"
                    required
                />
            </div>
            <div className="w-full md:w-32">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Inicio</label>
                <input
                    type="time"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                    className="w-full border p-2 rounded"
                    required
                />
            </div>
            <div className="w-full md:w-32">
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1">Fin</label>
                <input
                    type="time"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                    className="w-full border p-2 rounded"
                    required
                />
            </div>
            <button disabled={loading} type="submit" className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded h-[42px] w-full md:w-auto font-medium">
                {loading ? '...' : 'Crear Turno'}
            </button>
        </form>
    );
}