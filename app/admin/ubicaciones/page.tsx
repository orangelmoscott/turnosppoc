import LocationsManager from "@/components/admin/LocationsManager";

export default function AdminLocationsPage() {
    return (
        <main className="min-h-screen bg-gray-100 p-8">
            <div className="max-w-5xl mx-auto">
                <h1 className="text-3xl font-bold mb-2 text-gray-800">Gestión de Ubicaciones</h1>
                <p className="text-gray-500 mb-8">Registra los puntos donde se realizan los turnos (ej: Mercados, Plazas).</p>

                <div className="bg-white p-6 shadow-md rounded-xl">
                    <LocationsManager />
                </div>
            </div>
        </main>
    );
}