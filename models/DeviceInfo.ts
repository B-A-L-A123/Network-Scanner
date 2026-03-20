export class DeviceInfo {
    public Name: string;
    public Address: string;
    public Mac?: string; // Optional MAC address
    
    constructor(address: string, hostname: string, mac?: string) {
        this.Address = address;
        this.Name = hostname;
        this.Mac = mac;
    }
}