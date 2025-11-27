import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Users, ArrowRight, Plus, X, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { motion, AnimatePresence } from 'framer-motion';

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
  const [contacts, setContacts] = useState([{ email: '', name: '' }]);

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

  const handleAddContact = () => {
    setContacts([...contacts, { email: '', name: '' }]);
  };

  const handleRemoveContact = (index) => {
    setContacts(contacts.filter((_, i) => i !== index));
  };

  const handleContactChange = (index, field, value) => {
    const updated = [...contacts];
    updated[index][field] = value;
    setContacts(updated);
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
      // Save contacts
      setIsLoading(true);
      try {
        const user = await base44.auth.me();
        const validContacts = contacts.filter(c => c.email.trim());
        
        for (const contact of validContacts) {
          await base44.entities.Connection.create({
            user_id: user.id,
            connected_user_email: contact.email.trim(),
            connected_user_name: contact.name.trim() || contact.email.split('@')[0],
            status: 'pending'
          });
        }
        
        // Mark onboarding as complete
        await base44.auth.updateMe({ onboarding_complete: true });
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
      await base44.auth.updateMe({ onboarding_complete: true });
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
                Invite friends and family to connect
              </p>

              <div className="space-y-3 max-h-64 overflow-y-auto">
                {contacts.map((contact, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      placeholder="Email"
                      type="email"
                      value={contact.email}
                      onChange={(e) => handleContactChange(i, 'email', e.target.value)}
                      className="flex-1"
                    />
                    <Input
                      placeholder="Name (optional)"
                      value={contact.name}
                      onChange={(e) => handleContactChange(i, 'name', e.target.value)}
                      className="flex-1"
                    />
                    {contacts.length > 1 && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveContact(i)}
                        className="shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <Button
                variant="outline"
                onClick={handleAddContact}
                className="w-full mt-4"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add another
              </Button>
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