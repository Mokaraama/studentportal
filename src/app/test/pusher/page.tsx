"use client";

import { useEffect, useState } from "react";
import Pusher from 'pusher-js';

export default function PusherTest() {
  const [connectionStatus, setConnectionStatus] = useState("Disconnected");
  const [lastMessage, setLastMessage] = useState("");

  useEffect(() => {
    const pusher = new Pusher(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
      cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
      enabledTransports: ['ws', 'wss'],
    });

    pusher.connection.bind('connected', () => {
      setConnectionStatus("Connected");
      console.log('Pusher connected successfully');
    });

    pusher.connection.bind('disconnected', () => {
      setConnectionStatus("Disconnected");
      console.log('Pusher disconnected');
    });

    pusher.connection.bind('error', (error: Error) => {
      setConnectionStatus("Error");
      console.error('Pusher connection error:', error);
    });

    // Test channel
    const testChannel = pusher.subscribe('test-channel');
    
    testChannel.bind('test-event', (data: Record<string, unknown>) => {
      console.log('Received test event:', data);
      setLastMessage(JSON.stringify(data));
    });

    return () => {
      pusher.unsubscribe('test-channel');
      pusher.disconnect();
    };
  }, []);



  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-8">
          Pusher Connection Test
        </h1>
        
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Connection Status
          </h2>
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${
              connectionStatus === "Connected" ? "bg-green-500" :
              connectionStatus === "Error" ? "bg-red-500" : "bg-gray-400"
            }`}></div>
            <span className="text-gray-900 dark:text-white">{connectionStatus}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Configuration
          </h2>
          <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
            <p><strong>Pusher Key:</strong> {process.env.NEXT_PUBLIC_PUSHER_KEY || "Not set"}</p>
            <p><strong>Cluster:</strong> {process.env.NEXT_PUBLIC_PUSHER_CLUSTER || "Not set"}</p>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Last Message
          </h2>
          <p className="text-gray-900 dark:text-white">
            {lastMessage || "No messages received yet"}
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
            To test: Send an event named &quot;test-event&quot; to channel &quot;test-channel&quot; from your Pusher dashboard
          </p>
        </div>
      </div>
    </div>
  );
}