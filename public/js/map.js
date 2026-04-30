document.addEventListener('DOMContentLoaded', () => {
    // State variables for searching and filtering
    let allFacilities = [];
    let currentLat = 28.6139;
    let currentLng = 77.2090;

    // Initialize map
    const map = L.map('map').setView([currentLat, currentLng], 12); // Default to New Delhi

    // Add Google Maps tiles
    L.tileLayer('http://mt0.google.com/vt/lyrs=m&hl=en&x={x}&y={y}&z={z}', {
        maxZoom: 20,
        attribution: '© Google Maps'
    }).addTo(map);

    // Layer group for medical facilities
    const facilityLayer = L.layerGroup().addTo(map);

    // Custom icons for different facility types
    const createIcon = (color) => L.divIcon({
        className: 'custom-div-icon',
        html: `<div style='background-color:${color}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.5);'></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });

    const icons = {
        'hospital': createIcon('#EF4444'),    // Red
        'clinic': createIcon('#F59E0B'),      // Orange
        'pharmacy': createIcon('#10B981')     // Green
    };

    // Function to fetch facilities using backend API
    window.fetchMedicalFacilities = async function(lat, lng, radiusKm = 0) {
        currentLat = lat;
        currentLng = lng;
        
        // Clear existing markers before loading new ones
        facilityLayer.clearLayers();
        allFacilities = [];
        
        const hList = document.getElementById('hospitals-list');
        const cList = document.getElementById('clinics-list');
        const pList = document.getElementById('pharmacies-list');

        if (radiusKm === 0) {
            const promptMsg = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;"><i class="fa-solid fa-sliders mb-2" style="font-size: 1.5rem; color: var(--primary);"></i><br>Adjust the distance slider to find facilities near you.</div>';
            if (hList) hList.innerHTML = promptMsg;
            if (cList) cList.innerHTML = promptMsg;
            if (pList) pList.innerHTML = promptMsg;
            return;
        }

        const radiusMeters = radiusKm * 1000;
        const baseUrl = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
        const url = `${baseUrl}/api/facilities?lat=${lat}&lng=${lng}&radius=${radiusMeters}`;

        if (hList) hList.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Loading hospitals...</div>';
        if (cList) cList.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Loading clinics...</div>';
        if (pList) pList.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;">Loading medical stores...</div>';
        
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("Failed to fetch from backend");
            const data = await response.json();
            
            // Render map markers
            ['hospitals', 'clinics', 'medicalStores'].forEach(category => {
                data[category].forEach(f => {
                    allFacilities.push(f);
                    const marker = L.marker([f.lat, f.lng], { icon: icons[f.type] || icons['hospital'] });
                    marker.bindPopup(`
                        <b>${f.name}</b><br>
                        Type: ${f.type === 'pharmacy' ? 'Medical Store' : f.type.charAt(0).toUpperCase() + f.type.slice(1)}
                    `);
                    facilityLayer.addLayer(marker);
                });
            });
            
            renderCategorizedList(data);
        } catch (error) {
            console.error("Error fetching facilities:", error);
            const errorMsg = '<div style="text-align: center; color: #EF4444; padding: 1rem;">Failed to load facilities.</div>';
            if (hList) hList.innerHTML = errorMsg;
            if (cList) cList.innerHTML = errorMsg;
            if (pList) pList.innerHTML = errorMsg;
        }
    };

    function createFacilityCard(f, color, iconClass) {
        const distText = f.distance < 1000 ? Math.round(f.distance) + ' m' : (f.distance / 1000).toFixed(1) + ' km';
        const displayType = f.type === 'pharmacy' ? 'Medical Store' : f.type.charAt(0).toUpperCase() + f.type.slice(1);
        
        return `
            <div style="display: flex; align-items: center; padding: 1rem; border: 1px solid var(--border); border-radius: 0.5rem; background: var(--surface); cursor: pointer;" onclick="map.setView([${f.lat}, ${f.lng}], 16);">
                <div style="background: ${color}20; color: ${color}; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin-right: 1rem; font-size: 1.2rem; flex-shrink: 0;">
                    <i class="fa-solid ${iconClass}"></i>
                </div>
                <div style="flex: 1; min-width: 0;">
                    <h4 style="margin: 0 0 0.25rem 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                        <a href="https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lng}" target="_blank" onclick="event.stopPropagation();" style="color: var(--primary); text-decoration: none;" title="Get Directions">
                            ${f.name} <i class="fa-solid fa-diamond-turn-right" style="font-size: 0.8rem; margin-left: 4px;"></i>
                        </a>
                    </h4>
                    <div style="font-size: 0.85rem; color: var(--text-muted);">${displayType}${f.department !== 'N/A' ? ' &bull; ' + f.department : ''}</div>
                </div>
                <div style="text-align: right; margin-left: 1rem; flex-shrink: 0;">
                    <div style="font-weight: bold; color: #F59E0B; margin-bottom: 0.25rem; font-size: 0.9rem;"><i class="fa-solid fa-star"></i> ${f.rating}</div>
                    <div style="font-weight: bold; color: var(--primary);">${distText}</div>
                    <div style="font-size: 0.8rem; color: var(--text-muted);">away</div>
                </div>
            </div>
        `;
    }

    window.renderCategorizedList = function(data) {
        const hList = document.getElementById('hospitals-list');
        const cList = document.getElementById('clinics-list');
        const pList = document.getElementById('pharmacies-list');
        
        const noResults = '<div style="text-align: center; color: var(--text-muted); padding: 1rem;">No facilities found in this area.</div>';
        
        if (hList) {
            if (data.hospitals.length === 0) hList.innerHTML = noResults;
            else hList.innerHTML = data.hospitals.map(f => createFacilityCard(f, '#EF4444', 'fa-hospital')).join('');
        }
        
        if (cList) {
            if (data.clinics.length === 0) cList.innerHTML = noResults;
            else cList.innerHTML = data.clinics.map(f => createFacilityCard(f, '#F59E0B', 'fa-house-medical')).join('');
        }
        
        if (pList) {
            if (data.medicalStores.length === 0) pList.innerHTML = noResults;
            else pList.innerHTML = data.medicalStores.map(f => createFacilityCard(f, '#10B981', 'fa-pills')).join('');
        }
    };

    const distanceFilter = document.getElementById('distance-filter');
    const distanceDisplay = document.getElementById('distance-display');
    if (distanceFilter) {
        distanceFilter.addEventListener('input', (e) => {
            if (distanceDisplay) distanceDisplay.textContent = e.target.value + ' km';
        });
        distanceFilter.addEventListener('change', (e) => {
            fetchMedicalFacilities(currentLat, currentLng, e.target.value);
        });
    }

    const typeFilter = document.getElementById('facility-type-filter');
    if (typeFilter) {
        typeFilter.addEventListener('change', (e) => {
            const val = e.target.value;
            const sHosp = document.getElementById('section-hospitals');
            const sClin = document.getElementById('section-clinics');
            const sPhar = document.getElementById('section-pharmacies');
            
            if (sHosp) sHosp.style.display = (val === 'all' || val === 'hospitals') ? 'block' : 'none';
            if (sClin) sClin.style.display = (val === 'all' || val === 'clinics') ? 'block' : 'none';
            if (sPhar) sPhar.style.display = (val === 'all' || val === 'pharmacies') ? 'block' : 'none';
        });
    }

    // Initial fetch for default location
    fetchMedicalFacilities(28.6139, 77.2090, 0);

    // Try to get user's location
    const storedLocation = sessionStorage.getItem('userLocation');

    const addUserMarker = (latitude, longitude) => {
        map.setView([latitude, longitude], 13);
        
        // Add user marker
        L.circleMarker([latitude, longitude], {
            color: 'var(--primary)',
            fillColor: '#4F46E5',
            fillOpacity: 0.5,
            radius: 8
        }).addTo(map).bindPopup('Your Location').openPopup();
        
        // Fetch facilities near user
        fetchMedicalFacilities(latitude, longitude, 0);
    };

    if (storedLocation) {
        try {
            const { latitude, longitude } = JSON.parse(storedLocation);
            addUserMarker(latitude, longitude);
        } catch (e) {
            console.error("Error parsing stored location", e);
        }
    } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(position => {
            const { latitude, longitude } = position.coords;
            
            // Save to sessionStorage to prevent repeated prompts in the same session
            sessionStorage.setItem('userLocation', JSON.stringify({ latitude, longitude }));
            
            addUserMarker(latitude, longitude);
        }, () => {
            console.log("Geolocation permission denied or unavailable.");
        });
    }
});
