import React, { useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { createPageUrl } from '../utils';

export default function Unsubscribe() {
  const [status, setStatus] = useState('loading'); // loading, success, error
  const [message, setMessage] = useState('');

  useEffect(() => {
    const unsubscribe = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const token = urlParams.get('token');

      if (!token) {
        setStatus('error');
        setMessage('No unsubscribe token provided.');
        return;
      }

      try {
        const { data } = await base44.functions.invoke('unsubscribeConnection', { token });
        
        if (data.error) {
            setStatus('error');
            setMessage(data.error);
        } else {
            setStatus('success');
            setMessage(data.message || "You have been successfully unsubscribed from updates.");
        }
      } catch (error) {
        console.error("Unsubscribe failed", error);
        setStatus('error');
        setMessage('An error occurred while processing your request. Please try again.');
      }
    };

    unsubscribe();
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex items-center justify-center">
             {status === 'loading' && <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />}
             {status === 'success' && <CheckCircle2 className="w-12 h-12 text-green-500" />}
             {status === 'error' && <XCircle className="w-12 h-12 text-red-500" />}
          </div>
          <CardTitle className="text-2xl font-bold text-gray-900">
            {status === 'loading' && 'Unsubscribing...'}
            {status === 'success' && 'Unsubscribed'}
            {status === 'error' && 'Error'}
          </CardTitle>
          <CardDescription>
            Location Updates
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center space-y-6">
          <p className="text-gray-600">
            {status === 'loading' && "Please wait while we remove you from the list."}
            {message}
          </p>

          {status !== 'loading' && (
            <Button 
                onClick={() => window.location.href = createPageUrl('Home')}
                variant="outline"
            >
                Return to Home
            </Button>
          )}
        </CardContent>
        <div className="p-6 border-t border-gray-50 text-center">
            <p className="text-xs text-gray-400 font-medium uppercase tracking-wider">Unlock your world</p>
        </div>
      </Card>
    </div>
  );
}