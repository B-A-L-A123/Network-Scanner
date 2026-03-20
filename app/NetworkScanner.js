import React, { useState } from 'react';
import { Wifi, Search, AlertCircle, CheckCircle, Loader, Monitor, Smartphone, Tv, Printer, Router, HardDrive, RefreshCw, Network } from 'lucide-react';

const NetworkScanner = () => {
  const [devices, setDevices] = useState([]);
  const [connections, setConnections] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState(null);
  const [scanProgress, setScanProgress] = useState('');
  const [scanStats, setScanStats] = useState({ scanned: 0, total: 0, found: 0 });

  const API_URL = 'http://localhost:3000';

  const getDeviceIcon = (hostname) => {
    const name = hostname.toLowerCase();
    if (name.includes('iphone') || name.includes('android') || name.includes('mobile')) {
      return <Smartphone className="text-blue-500" size={24} />;
    } else if (name.includes('tv') || name.includes('roku') || name.includes('chromecast')) {
      return <Tv className="text-purple-500" size={24} />;
    } else if (name.includes('printer') || name.includes('hp') || name.includes('canon')) {
      return <Printer className="text-green-500" size={24} />;
    } else if (name.includes('router') || name.includes('gateway')) {
      return <Router className="text-red-500" size={24} />;
    } else if (name.includes('pc') || name.includes('laptop') || name.includes('desktop')) {
      return <Monitor className="text-gray-600" size={24} />;
    }
    return <HardDrive className="text-gray-400" size={24} />;
  };

  const fetchConnections = async () => {
    try {
      const response = await fetch(`${API_URL}/api/connections`);
      const data = await response.json();
      if (data.success) {
        setConnections(data.connections);
      }
    } catch (err) {
      console.error('Failed to fetch connections:', err);
    }
  };

  const startScan = async () => {
    setIsScanning(true);
    setError(null);
    setDevices([]);
    setScanProgress('Initializing network scan...');
    setScanStats({ scanned: 0, total: 254, found: 0 });
    
    try {
      await fetchConnections();
      
      setScanProgress('Scanning network (this may take 1-2 minutes)...');
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 180000); // 3 minute timeout
      
      const response = await fetch(`${API_URL}/api/scan/network`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.success) {
        setDevices(data.devices || []);
        setScanStats({
          scanned: data.scannedAddresses || 254,
          total: data.scannedAddresses || 254,
          found: data.foundDevices || data.devices.length
        });
        setScanProgress(`Scan complete! Found ${data.devices.length} device${data.devices.length !== 1 ? 's' : ''}`);
      } else {
        throw new Error(data.error || 'Scan failed');
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        setError('Scan timeout - The scan took too long. Please try again.');
      } else if (err.message.includes('Failed to fetch')) {
        setError('Cannot connect to server. Make sure the backend is running on http://localhost:3000');
      } else {
        setError(err.message || 'Scan failed');
      }
      setScanProgress('');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 mb-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-indigo-600 p-3 rounded-xl">
                <Network className="text-white" size={32} />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-800">Network Scanner</h1>
                <p className="text-gray-600 mt-1">Discover devices on your local network</p>
              </div>
            </div>
            <button
              onClick={startScan}
              disabled={isScanning}
              className={`flex items-center justify-center gap-3 px-6 py-3 rounded-xl font-semibold transition-all transform hover:scale-105 ${
                isScanning
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg'
              }`}
            >
              {isScanning ? (
                <>
                  <Loader className="animate-spin" size={20} />
                  Scanning...
                </>
              ) : (
                <>
                  <Search size={20} />
                  Start Scan
                </>
              )}
            </button>
          </div>
          
          {/* Network Info */}
          {connections.length > 0 && (
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Wifi className="text-blue-600" size={18} />
                <h3 className="font-semibold text-blue-900">Active Network</h3>
              </div>
              {connections.map((conn, idx) => (
                <div key={idx} className="text-sm text-blue-800">
                  <span className="font-medium">{conn.Name}</span> - {conn.Address}
                </div>
              ))}
            </div>
          )}
          
          {/* Progress/Status */}
          {scanProgress && (
            <div className="mt-4 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl">
              <div className="flex items-center gap-3">
                {isScanning && <Loader className="animate-spin text-blue-600" size={20} />}
                {!isScanning && devices.length > 0 && <CheckCircle className="text-green-600" size={20} />}
                <p className="text-blue-900 font-medium">{scanProgress}</p>
              </div>
              {isScanning && (
                <div className="mt-3">
                  <div className="flex justify-between text-sm text-blue-700 mb-1">
                    <span>Progress</span>
                    <span>{scanStats.found} devices found</span>
                  </div>
                  <div className="w-full bg-blue-200 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-blue-600 to-indigo-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${(scanStats.scanned / scanStats.total) * 100}%` }}
                    ></div>
                  </div>
                </div>
              )}
            </div>
          )}
          
          {/* Error Display */}
          {error && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={20} />
              <div>
                <p className="text-red-900 font-semibold">Error</p>
                <p className="text-red-700 text-sm mt-1">{error}</p>
                <button 
                  onClick={startScan}
                  className="mt-3 text-sm text-red-700 font-semibold hover:text-red-800 flex items-center gap-1"
                >
                  <RefreshCw size={14} />
                  Try Again
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Devices Grid */}
        {devices.length > 0 && (
          <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <CheckCircle className="text-green-600" size={28} />
                <h2 className="text-2xl font-bold text-gray-800">
                  Found {devices.length} Device{devices.length !== 1 ? 's' : ''}
                </h2>
              </div>
              <button
                onClick={startScan}
                className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-semibold"
              >
                <RefreshCw size={18} />
                Rescan
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {devices.map((device, idx) => (
                <div
                  key={idx}
                  className="p-5 border-2 border-gray-200 rounded-xl hover:border-blue-400 hover:shadow-lg transition-all duration-200 bg-gradient-to-br from-white to-gray-50"
                >
                  <div className="flex items-start gap-4">
                    <div className="bg-gray-100 p-3 rounded-lg">
                      {getDeviceIcon(device.Name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-800 mb-1 truncate">
                        {device.Name || 'Unknown Device'}
                      </h3>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-gray-500 font-medium">IP:</span>
                          <code className="text-sm text-blue-600 font-mono bg-blue-50 px-2 py-0.5 rounded">
                            {device.Address}
                          </code>
                        </div>
                        {device.Mac && (
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 font-medium">MAC:</span>
                            <code className="text-xs text-gray-600 font-mono">
                              {device.Mac}
                            </code>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {!isScanning && devices.length === 0 && !error && (
          <div className="bg-white rounded-2xl shadow-xl p-12 text-center">
            <div className="bg-gradient-to-br from-blue-100 to-indigo-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6">
              <Wifi className="text-blue-600" size={48} />
            </div>
            <h3 className="text-2xl font-bold text-gray-700 mb-3">Ready to Scan</h3>
            <p className="text-gray-600 mb-6 max-w-md mx-auto">
              Click the "Start Scan" button above to discover all devices connected to your network
            </p>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-gray-500">
              <div className="flex items-center gap-2">
                <Smartphone size={16} />
                <span>Phones</span>
              </div>
              <div className="flex items-center gap-2">
                <Monitor size={16} />
                <span>Computers</span>
              </div>
              <div className="flex items-center gap-2">
                <Tv size={16} />
                <span>Smart TVs</span>
              </div>
              <div className="flex items-center gap-2">
                <Printer size={16} />
                <span>Printers</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NetworkScanner;