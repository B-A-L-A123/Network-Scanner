import { networkInterfaces } from 'os';
import * as dns from 'dns';
import { ConnectionInfo } from './models/ConnectionInfo';
import { DeviceInfo } from './models/DeviceInfo';

export class NetworkDevicesScannerAPI {
    
    public findConnections(): ConnectionInfo[] {
        const nets = networkInterfaces();
        const results: ConnectionInfo[] = [];
        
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
    
    public async findDevices(connectionSelected: ConnectionInfo, onProgress?: (current: number, total: number) => void): Promise<DeviceInfo[]> {
        const results: DeviceInfo[] = [];
        const globalAddress = this.getFormattedAddress(connectionSelected.Address);
        const addressesToTest: string[] = this.generateAddressListToTest(globalAddress);
        
        let completed = 0;
        const total = addressesToTest.length;
        
        // Scan in batches to avoid overwhelming the system
        const batchSize = 20;
        for (let i = 0; i < addressesToTest.length; i += batchSize) {
            const batch = addressesToTest.slice(i, i + batchSize);
            
            const batchResults = await Promise.allSettled(
                batch.map(async (address) => {
                    try {
                        const hostname = await this.getHostname(address);
                        completed++;
                        
                        if (onProgress) {
                            onProgress(completed, total);
                        }
                        
                        if (hostname) {
                            return new DeviceInfo(address, hostname);
                        }
                        return null;
                    } catch (error) {
                        completed++;
                        if (onProgress) {
                            onProgress(completed, total);
                        }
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
        
        return results;
    }
    
    private generateAddressListToTest(globalAddress: string): string[] {
        const addressesToTest: string[] = [];
        
        // Scan from 1 to 254 (skip 0 and 255)
        for (let i = 1; i < 255; i++) {
            addressesToTest.push(`${globalAddress}.${i}`);
        }
        
        return addressesToTest;
    }
    
    private getFormattedAddress(address: string): string {
        const cuttedAddress = address.split('.');
        cuttedAddress.splice(-1, 1);
        return cuttedAddress.join('.');
    }
    
    private async getHostname(ip: string): Promise<string> {
        return new Promise((resolve) => {
            // Set a timeout for DNS lookup (2 seconds)
            const timeoutId = setTimeout(() => {
                resolve('');
            }, 2000);
            
            dns.reverse(ip, (err: any, hostnames: string | any[]) => {
                clearTimeout(timeoutId);
                
                if (err || !hostnames || hostnames.length === 0) {
                    resolve('');
                } else {
                    resolve(hostnames[0]);
                }
            });
        });
    }
    
    // Additional utility method to check if host is alive
    private async isHostAlive(ip: string): Promise<boolean> {
        try {
            const hostname = await this.getHostname(ip);
            return hostname !== '';
        } catch {
            return false;
        }
    }
}