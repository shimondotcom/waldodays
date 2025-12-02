import React from 'react';
import { MapPin } from 'lucide-react';
import { cn } from "@/lib/utils";

export default function CityCard({ city, country, count, imageUrl, onClick }) {
    const [imgError, setImgError] = React.useState(false);

    return (
        <div 
            onClick={onClick}
            className="group relative aspect-[4/3] overflow-hidden rounded-xl cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300"
        >
            {/* Background Image */}
            <div className="absolute inset-0 bg-gray-200">
                {imageUrl && !imgError ? (
                    <img 
                        src={imageUrl} 
                        alt={city} 
                        onError={() => setImgError(true)}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-300">
                        <MapPin className="w-12 h-12" />
                    </div>
                )}
                {/* Gradient Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-90 group-hover:opacity-100 transition-opacity" />
            </div>

            {/* Content */}
            <div className="absolute bottom-0 left-0 p-5 text-white w-full">
                <h3 className="text-2xl font-bold tracking-tight mb-1 group-hover:translate-x-1 transition-transform">
                    {city}
                </h3>
                <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white/80 uppercase tracking-wider">
                        {country}
                    </p>
                    <span className="text-xs font-semibold bg-white/20 backdrop-blur-md px-2 py-1 rounded-full border border-white/10">
                        {count} {count === 1 ? 'Place' : 'Places'}
                    </span>
                </div>
            </div>
        </div>
    );
}