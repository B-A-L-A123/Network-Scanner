// routes/scanner.ts
import express from 'express';
import { NetworkDevicesScannerAPI } from '../NetworkDevicesScannerAPI';

const router = express.Router();
const scanner = new NetworkDevicesScannerAPI();

// Get available network connections
router.get('/connections', (req, res) => {
    try {
        const connections = scanner.findConnections();
        res.json({ connections });
    } catch (error) {
        res.status(500).json({ error: 'Failed to find connections' });
    }
});

// Scan network for devices
router.post('/scan/network', async (req, res) => {
    try {
        const connections = scanner.findConnections();
        
        if (connections.length === 0) {
            return res.status(404).json({ error: 'No network connections found' });
        }
        
        // Use the first available connection
        const connection = connections[0];
        
        // Set timeout for the entire scan
        req.setTimeout(120000); // 2 minutes
        
        const devices = await scanner.findDevices(connection);
        
        res.json({ 
            devices,
            connection: {
                name: connection.Name,
                address: connection.Address
            }
        });
    } catch (error) {
        console.error('Scan error:', error);
        res.status(500).json({ error: 'Network scan failed' });
    }
});

export default router;