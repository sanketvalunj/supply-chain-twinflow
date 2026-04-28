import { shipmentRepository } from '../repositories/ShipmentRepository';
import { redis, getCacheKey, getCacheTTL } from '../lib/redis';

export class MapService {
    async getShipmentClusters() {
        const cacheKey = getCacheKey('map', 'shipments');

        // Try cache
        const cached = await redis.get(cacheKey);
        if (cached) {
            return JSON.parse(cached);
        }

        // Get locations grouped by geo coordinates
        const clusters = await shipmentRepository.getGroupedByLocation();

        // Cache result (longer TTL for map)
        await redis.setex(cacheKey, getCacheTTL() * 2, JSON.stringify(clusters));

        return clusters;
    }

    /**
     * Get default markers for 12 major world cities
     */
    async getDefaultMarkers() {
        // These are the 12 cities from the frontend dummy data
        const cities = [
            { location: 'London, UK', lat: 51.5074, lng: -0.1278 },
            { location: 'Paris, France', lat: 48.8566, lng: 2.3522 },
            { location: 'Berlin, Germany', lat: 52.52, lng: 13.405 },
            { location: 'New York, USA', lat: 40.7128, lng: -74.006 },
            { location: 'Los Angeles, USA', lat: 34.0522, lng: -118.2437 },
            { location: 'Tokyo, Japan', lat: 35.6762, lng: 139.6503 },
            { location: 'Hong Kong', lat: 22.3193, lng: 114.1694 },
            { location: 'Sydney, Australia', lat: -33.8688, lng: 151.2093 },
            { location: 'Singapore', lat: 1.3521, lng: 103.8198 },
            { location: 'Mumbai, India', lat: 19.076, lng: 72.8777 },
            { location: 'Delhi, India', lat: 28.6139, lng: 77.209 },
            { location: 'São Paulo, Brazil', lat: -23.5505, lng: -46.6333 },
        ];

        // Get actual shipment data for these cities
        const shipments = await shipmentRepository.findAll({ limit: 10000 });

        // Map shipments to cities
        const markerMap = new Map<string, any>();

        cities.forEach((city) => {
            markerMap.set(city.location, {
                lat: city.lat,
                lng: city.lng,
                location: city.location,
                count: 0,
                statusBreakdown: {
                    early: 0,
                    onTime: 0,
                    late: 0,
                    unknown: 0,
                },
            });
        });

        // Count shipments for each city (randomly distributed for demo)
        shipments.forEach((ship) => {
            const randomCity = cities[Math.floor(Math.random() * cities.length)];
            const marker = markerMap.get(randomCity.location);
            if (marker) {
                marker.count++;
                if (ship.status === 'EARLY') marker.statusBreakdown.early++;
                else if (ship.status === 'ON_TIME') marker.statusBreakdown.onTime++;
                else if (ship.status === 'LATE') marker.statusBreakdown.late++;
                else marker.statusBreakdown.unknown++;
            }
        });

        return Array.from(markerMap.values());
    }
}

export const mapService = new MapService();
