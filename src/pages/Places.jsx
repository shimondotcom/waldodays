import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Compass, Search, Plus, MapPin, Star, ExternalLink, Trash2, List, CheckCircle2, RefreshCw, ArrowLeft, Link as LinkIcon, Map as MapIcon } from 'lucide-react';
import CityCard from '@/components/places/CityCard';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function Places() {
    const [searchQuery, setSearchQuery] = useState('');
    const [searchLocation, setSearchLocation] = useState('');
    const [urlQuery, setUrlQuery] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [isResolvingUrl, setIsResolvingUrl] = useState(false);
    const [searchResults, setSearchResults] = useState([]);
    const [showSearchDialog, setShowSearchDialog] = useState(false);
    const [showUrlDialog, setShowUrlDialog] = useState(false);
    const [selectedList, setSelectedList] = useState('My Places');
    const [selectedCity, setSelectedCity] = useState(null); // New state for city drill-down
    const [user, setUser] = useState(null);
    const [isSyncing, setIsSyncing] = useState(false);
    const [defaultVisibility, setDefaultVisibility] = useState('connections');

    const queryClient = useQueryClient();

    // Fetch user
    React.useEffect(() => {
        base44.auth.me().then(setUser);
    }, []);

    // Handle OAuth Code
    React.useEffect(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const code = urlParams.get('code');
        if (code) {
            const exchange = async () => {
                try {
                    await base44.functions.invoke('foursquare', {
                        action: 'exchange_token',
                        code,
                        redirect_uri: window.location.origin + '/places'
                    });
                    toast.success("Connected to Foursquare!");
                    // Refresh user to get the token
                    const updatedUser = await base44.auth.me();
                    setUser(updatedUser);
                    // Clean URL
                    window.history.replaceState({}, document.title, window.location.pathname);
                } catch (err) {
                    toast.error("Failed to connect: " + err.message);
                }
            };
            exchange();
        }
    }, []);

    // Fetch saved places
    const { data: savedPlaces = [], isLoading } = useQuery({
        queryKey: ['myPlaces'],
        queryFn: async () => {
            const user = await base44.auth.me();
            return base44.entities.Place.filter({ created_by: user.email }, '-created_date');
        }
    });

    // Save place mutation
    const savePlaceMutation = useMutation({
        mutationFn: (placeData) => base44.entities.Place.create(placeData),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
            toast.success("Place saved!");
            setShowSearchDialog(false);
        },
        onError: (err) => toast.error("Failed to save place: " + err.message)
    });

    // Delete place mutation
    const deletePlaceMutation = useMutation({
        mutationFn: (id) => base44.entities.Place.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
            toast.success("Place removed");
        }
    });

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery || !searchLocation) {
            toast.error("Please enter both a search term and location");
            return;
        }

        setIsSearching(true);
        try {
            const { data } = await base44.functions.invoke('foursquare', {
                action: 'search',
                query: searchQuery,
                near: searchLocation
            });
            setSearchResults(data.places || []);
        } catch (error) {
            toast.error("Search failed. Check your API Key or try again.");
            console.error(error);
        } finally {
            setIsSearching(false);
        }
    };

    const handleUrlImport = async (e) => {
        e.preventDefault();
        if (!urlQuery) return;

        setIsResolvingUrl(true);
        try {
            const { data } = await base44.functions.invoke('resolvePlaceFromUrl', {
                url: urlQuery
            });
            if (data.place) {
                // Directly check if saved or show in a "results" like view
                // For simplicity, let's set it as the single result in the search results and reuse that UI or show a specific confirmation
                setSearchResults([data.place]);
                setShowUrlDialog(false);
                setShowSearchDialog(true); // Reuse the search dialog to show the result and allow adding
                toast.success("Place found!");
            }
        } catch (error) {
            toast.error("Could not resolve place from URL. Try searching manually.");
        } finally {
            setIsResolvingUrl(false);
            setUrlQuery('');
        }
    };

    const handleSave = (place) => {
        savePlaceMutation.mutate({
            ...place,
            list_name: selectedList,
            visibility: defaultVisibility
        });
    };

    const handleConnectFoursquare = async () => {
        try {
            const { data } = await base44.functions.invoke('foursquare', {
                action: 'get_auth_url',
                redirect_uri: window.location.origin + '/places'
            });
            window.location.href = data.url;
        } catch (err) {
            toast.error("Error starting connection: " + err.message);
        }
    };

    const handleSyncCheckins = async () => {
        setIsSyncing(true);
        try {
            const { data } = await base44.functions.invoke('foursquare', {
                action: 'sync_checkins'
            });
            toast.success(`Imported ${data.count} new places from Swarm!`);
            queryClient.invalidateQueries({ queryKey: ['myPlaces'] });
        } catch (err) {
            toast.error("Sync failed: " + err.message);
        } finally {
            setIsSyncing(false);
        }
    };

    // Group places by City
    const cities = React.useMemo(() => {
        const groups = {};
        savedPlaces.forEach(place => {
            if (!place.city) return; // Skip places without city
            const key = `${place.city}::${place.country}`;
            if (!groups[key]) {
                groups[key] = {
                    id: key,
                    city: place.city,
                    country: place.country,
                    places: [],
                    image: null
                };
            }
            groups[key].places.push(place);
        });
        
        // Determine showcase image for each city
        return Object.values(groups).map(group => {
            // Find best image: prefer highly rated places with images
            const placeWithImage = group.places
                .filter(p => p.image_url)
                .sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
            
            return {
                ...group,
                image: placeWithImage?.image_url,
                count: group.places.length
            };
        }).sort((a, b) => b.count - a.count); // Sort by most places
    }, [savedPlaces]);

    // Filter logic
    const placesToDisplay = selectedCity 
        ? savedPlaces.filter(p => p.city === selectedCity.city && p.country === selectedCity.country)
        : savedPlaces;

    const lists = [...new Set(placesToDisplay.map(p => p.list_name || 'My Places'))];
    
    const filteredPlaces = selectedList === 'All' 
        ? placesToDisplay 
        : placesToDisplay.filter(p => (p.list_name || 'My Places') === selectedList);

    return (
        <div className="max-w-6xl mx-auto p-6 space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    {selectedCity ? (
                        <div className="flex items-center gap-3">
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => setSelectedCity(null)}
                                className="-ml-2 rounded-full"
                            >
                                <ArrowLeft className="w-6 h-6" />
                            </Button>
                            <div>
                                <h1 className="text-3xl font-bold text-gray-900">{selectedCity.city}</h1>
                                <p className="text-gray-500">{selectedCity.country}</p>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <h1 className="text-3xl font-bold text-gray-900">Places</h1>
                            <p className="text-gray-500">Discover and save fun things to do.</p>
                        </div>
                    )}

                    {/* Swarm status indicator - kept minimal */}
                    {user?.foursquare_access_token && (
                         <div className="mt-2 text-xs text-green-600 flex items-center bg-green-50 px-2 py-1 rounded-full w-fit">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Swarm Connected
                        </div>
                    )}
                </div>
                
                {/* Add Place Dropdown */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button className="bg-[#E53935] hover:bg-[#D32F2F] gap-2">
                            <Plus className="w-4 h-4" /> Add Place
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        {/* Swarm Option */}
                        <DropdownMenuItem 
                            onClick={() => {
                                if (user?.foursquare_access_token) {
                                    handleSyncCheckins();
                                } else {
                                    handleConnectFoursquare();
                                }
                            }}
                            className="cursor-pointer"
                        >
                            <RefreshCw className={`w-4 h-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                            <span>Import from Swarm</span>
                        </DropdownMenuItem>

                        <DropdownMenuSeparator />

                        {/* Map Link Option */}
                        <DropdownMenuItem onClick={() => setShowUrlDialog(true)} className="cursor-pointer">
                            <LinkIcon className="w-4 h-4 mr-2" />
                            <span>Paste Maps Link</span>
                        </DropdownMenuItem>

                        {/* Manual Search Option */}
                        <DropdownMenuItem onClick={() => setShowSearchDialog(true)} className="cursor-pointer">
                            <Search className="w-4 h-4 mr-2" />
                            <span>Search Manually</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>

                {/* Search Dialog (Reused for Manual + URL Result Display) */}
                <Dialog open={showSearchDialog} onOpenChange={setShowSearchDialog}>
                    <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>Search Places</DialogTitle>
                        </DialogHeader>

                        <form onSubmit={handleSearch} className="flex flex-col gap-4 my-4">
                            <div className="flex gap-2">
                                <Input 
                                    placeholder="What? (e.g., Pizza)" 
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="flex-1"
                                />
                                <Input 
                                    placeholder="Where? (e.g., NYC)" 
                                    value={searchLocation}
                                    onChange={(e) => setSearchLocation(e.target.value)}
                                    className="flex-1"
                                />
                            </div>
                            
                            <div className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border border-gray-100">
                                <div className="text-sm">
                                    <span className="font-medium text-gray-900">Visibility</span>
                                    <p className="text-xs text-gray-500">Who can see this place?</p>
                                </div>
                                <Select value={defaultVisibility} onValueChange={setDefaultVisibility}>
                                    <SelectTrigger className="w-[180px] h-8 bg-white">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="private">Private (Only Me)</SelectItem>
                                        <SelectItem value="connections">My Connections</SelectItem>
                                        <SelectItem value="public">Public</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <Button type="submit" disabled={isSearching} className="w-full bg-[#E53935]">
                                {isSearching ? "Searching..." : "Search Foursquare"}
                            </Button>
                        </form>

                        <div className="space-y-4 mt-4">
                            {searchResults.map((place) => {
                                const isAlreadySaved = savedPlaces.some(p => p.fsq_id === place.fsq_id);
                                return (
                                    <div key={place.fsq_id} className="flex gap-4 p-4 border rounded-lg bg-gray-50 items-start">
                                        {place.image_url ? (
                                            <img src={place.image_url} alt={place.name} className="w-20 h-20 object-cover rounded-md" />
                                        ) : (
                                            <div className="w-20 h-20 bg-gray-200 rounded-md flex items-center justify-center">
                                                <Compass className="w-8 h-8 text-gray-400" />
                                            </div>
                                        )}
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <h3 className="font-semibold text-lg">{place.name}</h3>
                                                {place.rating && (
                                                    <div className="flex items-center gap-1 text-sm bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                                                        <Star className="w-3 h-3 fill-current" />
                                                        {place.rating}
                                                    </div>
                                                )}
                                            </div>
                                            <p className="text-sm text-gray-600">{place.category}</p>
                                            <p className="text-xs text-gray-500 mt-1">{place.address}</p>

                                            <div className="mt-3">
                                                <Button 
                                                    size="sm" 
                                                    variant={isAlreadySaved ? "outline" : "default"}
                                                    disabled={isAlreadySaved}
                                                    onClick={() => handleSave(place)}
                                                    className={!isAlreadySaved ? "bg-[#E53935]" : ""}
                                                >
                                                    {isAlreadySaved ? "Saved" : "Add to List"}
                                                </Button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                            {searchResults.length === 0 && !isSearching && (
                                <p className="text-center text-gray-500 text-sm">Results will appear here.</p>
                            )}
                        </div>
                    </DialogContent>
                </Dialog>

                {/* URL Import Dialog */}
                <Dialog open={showUrlDialog} onOpenChange={setShowUrlDialog}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>Import from Map Link</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={handleUrlImport} className="space-y-4 mt-4">
                            <p className="text-sm text-gray-500">
                                Paste a link from Google Maps or Apple Maps to import a place.
                            </p>
                            <Input 
                                placeholder="https://maps.google.com/..." 
                                value={urlQuery}
                                onChange={(e) => setUrlQuery(e.target.value)}
                            />
                            <Button 
                                type="submit" 
                                disabled={isResolvingUrl || !urlQuery} 
                                className="w-full bg-[#E53935]"
                            >
                                {isResolvingUrl ? (
                                    <>
                                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                                        Resolving...
                                    </>
                                ) : (
                                    "Import Place"
                                )}
                            </Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            {!selectedCity && cities.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {cities.map((city) => (
                        <CityCard
                            key={city.id}
                            city={city.city}
                            country={city.country}
                            count={city.count}
                            imageUrl={city.image}
                            onClick={() => setSelectedCity(city)}
                        />
                    ))}
                </div>
            )}

            {selectedCity && (
                <div className="animate-in fade-in slide-in-from-right-4 duration-500">
                    {/* List Filter (only show when viewing a city) */}
                    <div className="flex gap-2 overflow-x-auto pb-4 mb-2">
                        <Button 
                            variant={selectedList === 'All' ? "default" : "outline"}
                            onClick={() => setSelectedList('All')}
                            className={selectedList === 'All' ? "bg-gray-900" : ""}
                        >
                            All in {selectedCity.city}
                        </Button>
                        {lists.map(list => (
                            <Button 
                                key={list}
                                variant={selectedList === list ? "default" : "outline"}
                                onClick={() => setSelectedList(list)}
                                className={selectedList === list ? "bg-gray-900" : ""}
                            >
                                {list}
                            </Button>
                        ))}
                    </div>

                    {/* Places Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredPlaces.map((place) => (
                            <div key={place.id} className="bg-white border rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group relative">
                                <div className="aspect-video bg-gray-100 relative">
                                    {place.image_url ? (
                                        <img src={place.image_url} alt={place.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                            <Compass className="w-12 h-12 text-gray-300" />
                                        </div>
                                    )}
                                    <div className="absolute top-3 right-3">
                                        <span className="px-2 py-1 bg-white/90 backdrop-blur rounded text-xs font-medium shadow-sm">
                                            {place.list_name}
                                        </span>
                                    </div>
                                </div>
                                <div className="p-4">
                                    <div className="flex justify-between items-start mb-1">
                                        <h3 className="font-bold text-gray-900 line-clamp-1">{place.name}</h3>
                                        {place.rating && (
                                            <span className="flex items-center text-xs font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                                                <Star className="w-3 h-3 mr-0.5 fill-current" />
                                                {place.rating}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-gray-500 mb-2">{place.category}</p>
                                    <div className="flex items-center text-xs text-gray-400 mb-4">
                                        <MapPin className="w-3 h-3 mr-1" />
                                        <span className="line-clamp-1">{place.address}, {place.city}</span>
                                    </div>
                                    
                                    <div className="flex justify-between items-center pt-3 border-t border-gray-100">
                                        {place.website_url && (
                                            <a 
                                                href={place.website_url} 
                                                target="_blank" 
                                                rel="noopener noreferrer"
                                                className="text-sm text-[#E53935] hover:underline flex items-center"
                                            >
                                                Visit Website <ExternalLink className="w-3 h-3 ml-1" />
                                            </a>
                                        )}
                                        <Button 
                                            variant="ghost" 
                                            size="icon" 
                                            className="text-gray-400 hover:text-red-500 ml-auto"
                                            onClick={() => {
                                                if(confirm("Remove this place?")) deletePlaceMutation.mutate(place.id);
                                            }}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Empty State (Global) */}
            {!isLoading && savedPlaces.length === 0 && (
                <div className="text-center py-12 border-2 border-dashed rounded-xl bg-gray-50">
                    <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Compass className="w-8 h-8 text-gray-400" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900">No places yet</h3>
                    <p className="text-gray-500 mb-4">Start building your lists by adding places.</p>
                    <Button onClick={() => setShowSearchDialog(true)} className="bg-[#E53935]">
                        Find Places
                    </Button>
                </div>
            )}
        </div>
    );
}