// server.js
import express from 'express';
import cors from 'cors';
import { networkInterfaces } from 'os';
import { promises as dns } from 'dns';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Helper class for Connection Info
class ConnectionInfo {
    constructor(name) {
        this.Name = name;
        this.Address = "";
    }
    
    setAddress(address) {
        this.Address = address;
    }
}

// Helper class for Device Info
class DeviceInfo {
    constructor(address, hostname, mac = null) {
        this.Address = address;
        this.Name = hostname;
        this.Mac = mac;
    }
}

// Network Scanner Class
class NetworkDevicesScannerAPI {
    findConnections() {
        const nets = networkInterfaces();
        const results = [];
        
        for (const name of Object.keys(nets)) {
            const interfaces = nets[name];
            if (!interfaces) continue;
            
            for (const net of interfaces) {
                // Skip over non-IPv4 and internal (i.e. 127.0.0.1) addresses
                if (net.family === 'IPv4' && !net.internal) {
                    let connectionInfo = results.find(x => x.Name === name);
                    
                    if (!connectionInfo) {
                        connectionInfo = new ConnectionInfo(name);
                        results.push(connectionInfo);
                    }
                    
                    connectionInfo.setAddress(net.address);
                }
            }
        }
        
        return results;
    }
    
    async findDevices(connectionSelected) {
        const results = [];
        const globalAddress = this.getFormattedAddress(connectionSelected.Address);
        const addressesToTest = this.generateAddressListToTest(globalAddress);
        
        console.log(`Scanning network: ${globalAddress}.0/24`);
        console.log(`Testing ${addressesToTest.length} addresses...`);
        
        // Scan in batches to avoid overwhelming the system
        const batchSize = 20;
        let completed = 0;
        
        for (let i = 0; i < addressesToTest.length; i += batchSize) {
            const batch = addressesToTest.slice(i, i + batchSize);
            
            const batchResults = await Promise.allSettled(
                batch.map(async (address) => {
                    try {
                        const hostname = await this.getHostname(address);
                        completed++;
                        
                        if (completed % 50 === 0) {
                            console.log(`Progress: ${completed}/${addressesToTest.length}`);
                        }
                        
                        if (hostname) {
                            console.log(`Found device: ${address} - ${hostname}`);
                            return new DeviceInfo(address, hostname);
                        }
                        return null;
                    } catch (error) {
                        completed++;
                        return null;
                    }
                })
            );
            
            // Add successful results
            batchResults.forEach(result => {
                if (result.status === 'fulfilled' && result.value) {
                    results.push(result.value);
                }
            });
        }
        
        console.log(`Scan complete! Found ${results.length} devices.`);
        return results;
    }
    
    generateAddressListToTest(globalAddress) {
        const addressesToTest = [];
        
        // Scan from 1 to 254 (skip 0 and 255)
        for (let i = 1; i < 255; i++) {
            addressesToTest.push(`${globalAddress}.${i}`);
        }
        
        return addressesToTest;
    }
    
    getFormattedAddress(address) {
        const cuttedAddress = address.split('.');
        cuttedAddress.splice(-1, 1);
        return cuttedAddress.join('.');
    }
    
    async getHostname(ip) {
        return new Promise((resolve) => {
            // Set a timeout for DNS lookup (2 seconds)
            const timeoutId = setTimeout(() => {
                resolve('');
            }, 2000);
            
            dns.reverse(ip)
                .then(hostnames => {
                    clearTimeout(timeoutId);
                    resolve(hostnames && hostnames.length > 0 ? hostnames[0] : '');
                })
                .catch(() => {
                    clearTimeout(timeoutId);
                    resolve('');
                });
        });
    }
}

// Create scanner instance
const scanner = new NetworkDevicesScannerAPI();

// Routes

// Health check
app.get('/', (req, res) => {
    res.json({ 
        status: 'Server is running',
        endpoints: {
            connections: 'GET /api/connections',
            scan: 'POST /api/scan/network'
        }
    });
});

// Get available network connections
app.get('/api/connections', (req, res) => {
    try {
        const connections = scanner.findConnections();
        res.json({ 
            success: true,
            connections 
        });
    } catch (error) {
        console.error('Error finding connections:', error);
        res.status(500).json({ 
            success: false,
            error: 'Failed to find connections' 
        });
    }
});

// Scan network for devices
app.post('/api/scan/network', async (req, res) => {
    try {
        const connections = scanner.findConnections();
        
        if (connections.length === 0) {
            return res.status(404).json({ 
                success: false,
                error: 'No network connections found' 
            });
        }
        
        // Use the first available connection or specified connection
        const connection = connections[0];
        
        console.log(`Starting network scan on ${connection.Name} (${connection.Address})`);
        
        const devices = await scanner.findDevices(connection);
        
        res.json({ 
            success: true,
            devices,
            connection: {
                name: connection.Name,
                address: connection.Address
            },
            scannedAddresses: 254,
            foundDevices: devices.length
        });
    } catch (error) {
        console.error('Scan error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Network scan failed',
            message: error.message
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`✅ Network Scanner Server running on port ${PORT}`);
    console.log(`📡 Available endpoints:`);
    console.log(`   - GET  http://localhost:${PORT}/`);
    console.log(`   - GET  http://localhost:${PORT}/api/connections`);
    console.log(`   - POST http://localhost:${PORT}/api/scan/network`);
    
    // Display available network interfaces
    const connections = scanner.findConnections();
    if (connections.length > 0) {
        console.log(`\n🌐 Available network interfaces:`);
        connections.forEach(conn => {
            console.log(`   - ${conn.Name}: ${conn.Address}`);
        });
    }
});

// Error handling
process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    process.exit(1);
});