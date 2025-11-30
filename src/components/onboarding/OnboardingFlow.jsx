import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Users, ArrowRight, Plus, X, Loader2, Mail, Phone } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';
import { Checkbox } from "@/components/ui/checkbox";

const STEPS = ['location', 'contacts'];

export default function OnboardingFlow({ onComplete }) {
  const [step, setStep] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  
  // Location state
  const [locationInput, setLocationInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  
  // Contacts state
  const [contacts, setContacts] = useState([]);
  const [selectedContacts, setSelectedContacts] = useState(new Set());
  const [contactsLoaded, setContactsLoaded] = useState(false);
  const [loadingContacts, setLoadingContacts] = useState(false);

  const fetchSuggestions = async (query) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    setLoadingSuggestions(true);
    try {
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Given the location query "${query}", return up to 5 matching cities. Return JSON array with objects containing: city, country, country_code (ISO 2-letter code), lat, lng`,
        response_json_schema: {
          type: "object",
          properties: {
            locations: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  city: { type: "string" },
                  country: { type: "string" },
                  country_code: { type: "string" },
                  lat: { type: "number" },
                  lng: { type: "number" }
                }
              }
            }
          }
        }
      });
      setSuggestions(result.locations || []);
    } catch (e) {
      console.error(e);
    }
    setLoadingSuggestions(false);
  };

  const handleLocationSelect = (loc) => {
    setSelectedLocation(loc);
    setLocationInput(`${loc.city}, ${loc.country}`);
    setSuggestions([]);
  };

  const handleGoogleImport = () => {
    // Google Contacts OAuth - opens in popup
    const clientId = ''; // Would need to be configured
    const scope = 'https://www.googleapis.com/auth/contacts.readonly';
    const redirectUri = window.location.origin + '/oauth/google-contacts';
    
    // For now, show a message that this feature requires setup
    alert('Google Contacts integration requires OAuth setup. Please add contacts manually for now.');
  };

  const toggleContact = (email) => {
    const newSelected = new Set(selectedContacts);
    if (newSelected.has(email)) {
      newSelected.delete(email);
    } else {
      newSelected.add(email);
    }
    setSelectedContacts(newSelected);
  };

  const toggleAllContacts = () => {
    if (selectedContacts.size === contacts.length) {
      setSelectedContacts(new Set());
    } else {
      setSelectedContacts(new Set(contacts.map(c => c.email)));
    }
  };

  const handleNext = async () => {
    if (step === 0 && selectedLocation) {
      // Save location
      setIsLoading(true);
      try {
        await base44.entities.LocationEvent.create({
          city: selectedLocation.city,
          country: selectedLocation.country,
          country_code: selectedLocation.country_code,
          start_date: new Date().toISOString().split('T')[0],
          coordinates: { lat: selectedLocation.lat, lng: selectedLocation.lng },
          visibility: 'connections'
        });
      } catch (e) {
        console.error(e);
      }
      setIsLoading(false);
      setStep(1);
    } else if (step === 1) {
      // Save selected contacts
      setIsLoading(true);
      try {
        const userData = await base44.auth.me();
        const contactsToAdd = contacts.filter(c => selectedContacts.has(c.email));
        
        for (const contact of contactsToAdd) {
          await base44.entities.Connection.create({
            user_id: userData.id,
            connected_user_email: contact.email,
            connected_user_name: contact.name || contact.email.split('@')[0],
            status: 'pending'
          });
        }
        
        // Mark onboarding as complete
        await base44.functions.invoke('updateProfile', { onboarding_complete: true });
      } catch (e) {
        console.error(e);
      }
      setIsLoading(false);
      onComplete();
    }
  };

  const handleSkip = async () => {
    if (step === 1) {
      setIsLoading(true);
      await base44.functions.invoke('updateProfile', { onboarding_complete: true });
      setIsLoading(false);
      onComplete();
    }
  };

  const canProceed = step === 0 ? !!selectedLocation : true;

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className={`h-2 w-16 rounded-full transition-colors ${
                i <= step ? 'bg-[#E53935]' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div
              key="location"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
            >
              <div className="flex items-center justify-center w-14 h-14 bg-red-50 rounded-xl mb-6 mx-auto">
                <MapPin className="w-7 h-7 text-[#E53935]" />
              </div>
              
              <h1 className="text-2xl font-bold text-gray-900 text-center mb-2">
                Where are you right now?
              </h1>
              <p className="text-gray-500 text-center mb-6">
                Share your current location with your network
              </p>

              <div className="relative">
                <Input
                  placeholder="Search for a city..."
                  value={locationInput}
                  onChange={(e) => {
                    setLocationInput(e.target.value);
                    setSelectedLocation(null);
                    fetchSuggestions(e.target.value);
                  }}
                  className="h-12 text-lg"
                />
                {loadingSuggestions && (
                  <Loader2 className="absolute right-3 top-3.5 w-5 h-5 animate-spin text-gray-400" />
                )}
                
                {suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-gray-200 rounded-xl shadow-lg z-10 overflow-hidden">
                    {suggestions.map((loc, i) => (
                      <button
                        key={i}
                        onClick={() => handleLocationSelect(loc)}
                        className="w-full px-4 py-3 text-left hover:bg-gray-50 flex items-center gap-3 border-b last:border-b-0"
                      >
                        <MapPin className="w-4 h-4 text-gray-400" />
                        <span>{loc.city}, {loc.country}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedLocation && (
                <div className="mt-4 p-3 bg-green-50 rounded-lg text-green-700 text-sm flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {selectedLocation.city}, {selectedLocation.country}
                </div>
              )}
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="contacts"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100"
            >
              <div className="flex items-center justify-center w-14 h-14 bg-red-50 rounded-xl mb-6 mx-auto">
                <Users className="w-7 h-7 text-[#E53935]" />
              </div>
              
              <h1 className="text-2xl font-bold text-gray-900 text-center mb-2">
                Add your people
              </h1>
              <p className="text-gray-500 text-center mb-6">
                Import contacts to find friends on Waldo
              </p>

              {!contactsLoaded ? (
                <div className="space-y-3">
                  <Button
                    variant="outline"
                    onClick={handleGoogleImport}
                    disabled={loadingContacts}
                    className="w-full h-14 justify-start px-4 border-gray-200 hover:bg-gray-50"
                  >
                    <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center mr-3 border">
                      <svg viewBox="0 0 24 24" className="w-6 h-6">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                      </svg>
                    </div>
                    <div className="text-left">
                      <div className="font-medium text-gray-900">Import from Google</div>
                      <div className="text-sm text-gray-500">Connect your Gmail contacts</div>
                    </div>
                  </Button>

                  <Button
                    variant="outline"
                    disabled
                    className="w-full h-14 justify-start px-4 border-gray-200 opacity-50"
                  >
                    <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mr-3">
                      <Phone className="w-5 h-5 text-gray-400" />
                    </div>
                    <div className="text-left">
                      <div className="font-medium text-gray-500">Import from Phone</div>
                      <div className="text-sm text-gray-400">Coming soon</div>
                    </div>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between mb-2">
                    <button 
                      onClick={toggleAllContacts}
                      className="text-sm text-[#E53935] font-medium"
                    >
                      {selectedContacts.size === contacts.length ? 'Deselect all' : 'Select all'}
                    </button>
                    <span className="text-sm text-gray-500">
                      {selectedContacts.size} selected
                    </span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {contacts.map((contact, i) => (
                      <div 
                        key={i} 
                        onClick={() => toggleContact(contact.email)}
                        className="flex items-center gap-3 p-3 rounded-lg border border-gray-100 hover:bg-gray-50 cursor-pointer"
                      >
                        <Checkbox 
                          checked={selectedContacts.has(contact.email)}
                          onCheckedChange={() => toggleContact(contact.email)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-gray-900 truncate">{contact.name}</div>
                          <div className="text-sm text-gray-500 truncate">{contact.email}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Actions */}
        <div className="mt-6 flex gap-3">
          {step === 1 && (
            <Button
              variant="ghost"
              onClick={handleSkip}
              disabled={isLoading}
              className="flex-1"
            >
              Skip for now
            </Button>
          )}
          <Button
            onClick={handleNext}
            disabled={!canProceed || isLoading}
            className="flex-1 bg-[#E53935] hover:bg-[#D32F2F] h-12"
          >
            {isLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <>
                {step === 1 ? 'Finish' : 'Continue'}
                <ArrowRight className="w-5 h-5 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}