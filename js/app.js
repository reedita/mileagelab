
/* =========================================
   MILEAGELAB — VEHICLE MANAGEMENT
   Feature: FR-01
========================================= */

const STORAGE_KEY = "mileagelab_vehicles";
const ACTIVE_KEY = "mileagelab_active_vehicle";
const THEME_KEY = "mileagelab_theme";


// =========================================
// DOM ELEMENTS
// =========================================

const vehicleGrid = document.getElementById("vehicleGrid");
const emptyState = document.getElementById("emptyState");

const vehicleModal = document.getElementById("vehicleModal");
const vehicleForm = document.getElementById("vehicleForm");

const addVehicleButton = document.getElementById("addVehicleButton");
const emptyAddButton = document.getElementById("emptyAddButton");
const mobileAddButton = document.getElementById("mobileAddButton");

const closeModalButton = document.getElementById("closeModalButton");
const cancelButton = document.getElementById("cancelButton");

const vehicleSwitcher = document.getElementById("vehicleSwitcher");

const totalVehicles = document.getElementById("totalVehicles");
const activeVehicleName = document.getElementById("activeVehicleName");
const fuelTypeCount = document.getElementById("fuelTypeCount");
const vehicleCountLabel = document.getElementById("vehicleCountLabel");

const modalTitle = document.getElementById("modalTitle");
const saveVehicleButton = document.getElementById("saveVehicleButton");
const formError = document.getElementById("formError");

const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toastMessage");


// =========================================
// APPLICATION STATE
// =========================================

let vehicles = loadVehicles();

let activeVehicleId = localStorage.getItem(ACTIVE_KEY);

let editingVehicleId = null;
let toastTimeout;


// =========================================
// LOCAL STORAGE
// =========================================

function loadVehicles() {

    try {

        const savedVehicles = localStorage.getItem(STORAGE_KEY);

        const parsedVehicles = savedVehicles
            ? JSON.parse(savedVehicles)
            : [];

        if (!Array.isArray(parsedVehicles)) {
            return [];
        }

        return parsedVehicles.filter(vehicle =>
            vehicle &&
            typeof vehicle.id === "string" &&
            typeof vehicle.name === "string"
        );

    } catch (error) {

        console.error("Unable to load vehicle data:", error);

        return [];

    }

}


function saveVehicles() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(vehicles)
        );

        if (activeVehicleId) {
            localStorage.setItem(ACTIVE_KEY, activeVehicleId);
        } else {
            localStorage.removeItem(ACTIVE_KEY);
        }

    } catch (error) {

        console.error("Unable to save vehicle data:", error);

        showToast("Unable to save. Browser storage may be full.");

    }

}


// =========================================
// HELPER FUNCTIONS
// =========================================

function generateId() {

    if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID();
    }

    return Date.now().toString(36) +
        Math.random().toString(36).slice(2);

}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[char];

    });

}


function getVehicleIcon(type) {

    const icons = {
        Car: "car-front",
        SUV: "car-front",
        Motorcycle: "bike",
        Pickup: "truck",
        Truck: "truck",
        Other: "car"
    };

    return icons[type] || "car-front";

}


function getActiveVehicle() {

    return vehicles.find(
        vehicle => vehicle.id === activeVehicleId
    ) || null;

}


// =========================================
// MODAL MANAGEMENT
// =========================================

function openModal(vehicle = null) {

    vehicleForm.reset();

    formError.textContent = "";

    editingVehicleId = vehicle ? vehicle.id : null;

    if (vehicle) {

        modalTitle.textContent = "Edit vehicle";

        saveVehicleButton.innerHTML =
            '<i data-lucide="save"></i> Update vehicle';

        document.getElementById("vehicleName").value = vehicle.name;
        document.getElementById("vehicleMake").value = vehicle.make;
        document.getElementById("vehicleModel").value = vehicle.model;

        document.getElementById("vehicleYear").value =
            vehicle.year || "";

        document.getElementById("vehicleType").value = vehicle.type;
        document.getElementById("fuelType").value = vehicle.fuelType;

        document.getElementById("tankCapacity").value =
            vehicle.tankCapacity ?? "";

        document.getElementById("baselineMileage").value =
            vehicle.baselineMileage ?? "";

    } else {

        modalTitle.textContent = "Add a vehicle";

        saveVehicleButton.innerHTML =
            '<i data-lucide="plus"></i> Save vehicle';

    }

    vehicleModal.classList.add("show");

    document.body.style.overflow = "hidden";

    if (window.lucide) {
        lucide.createIcons();
    }

    setTimeout(() => {
        document.getElementById("vehicleName").focus();
    }, 100);

}


function closeModal() {

    vehicleModal.classList.remove("show");

    document.body.style.overflow = "";

    vehicleForm.reset();

    editingVehicleId = null;

    formError.textContent = "";

}


// =========================================
// FORM VALIDATION
// =========================================

function validateVehicle(data) {

    const year = Number(data.year);
    const tank = Number(data.tankCapacity);
    const mileage = Number(data.baselineMileage);

    if (!data.name || !data.make || !data.model) {

        return "Please complete all required fields.";

    }

    if (!data.type || !data.fuelType) {

        return "Please select a vehicle category and fuel type.";

    }

    if (data.year && (
        !Number.isInteger(year) ||
        year < 1886 ||
        year > 2099
    )) {

        return "Please enter a valid manufacturing year.";

    }

    if (data.tankCapacity !== "" && (
        !Number.isFinite(tank) ||
        tank <= 0
    )) {

        return "Tank capacity must be greater than zero.";

    }

    if (data.baselineMileage !== "" && (
        !Number.isFinite(mileage) ||
        mileage <= 0
    )) {

        return "Mileage must be greater than zero.";

    }

    return null;

}


// =========================================
// ADD / EDIT VEHICLE
// =========================================

vehicleForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const vehicleData = {

        name: document.getElementById("vehicleName").value.trim(),

        make: document.getElementById("vehicleMake").value.trim(),

        model: document.getElementById("vehicleModel").value.trim(),

        year: document.getElementById("vehicleYear").value,

        type: document.getElementById("vehicleType").value,

        fuelType: document.getElementById("fuelType").value,

        tankCapacity: document.getElementById("tankCapacity").value,

        baselineMileage: document.getElementById("baselineMileage").value

    };


    const validationError = validateVehicle(vehicleData);

    if (validationError) {

        formError.textContent = validationError;

        return;

    }


    const normalizedData = {

        ...vehicleData,

        year: vehicleData.year
            ? Number(vehicleData.year)
            : null,

        tankCapacity: vehicleData.tankCapacity
            ? Number(vehicleData.tankCapacity)
            : null,

        baselineMileage: vehicleData.baselineMileage
            ? Number(vehicleData.baselineMileage)
            : null

    };


    if (editingVehicleId) {

        const index = vehicles.findIndex(
            vehicle => vehicle.id === editingVehicleId
        );

        if (index === -1) {
            formError.textContent = "Vehicle could not be found.";
            return;
        }

        vehicles[index] = {

            ...vehicles[index],

            ...normalizedData,

            updatedAt: new Date().toISOString()

        };

        saveVehicles();

        renderGarage();

        closeModal();

        showToast("Vehicle updated successfully.");

    } else {

        const newVehicle = {

            id: generateId(),

            ...normalizedData,

            createdAt: new Date().toISOString(),

            updatedAt: new Date().toISOString()

        };

        vehicles.push(newVehicle);

        // Automatically select the first registered vehicle.
        if (vehicles.length === 1) {
            activeVehicleId = newVehicle.id;
        }

        saveVehicles();

        renderGarage();

        closeModal();

        showToast("Vehicle added to your garage.");

    }

});


// =========================================
// DELETE VEHICLE
// =========================================

function deleteVehicle(id) {

    const vehicle = vehicles.find(
        item => item.id === id
    );

    if (!vehicle) return;

    const confirmed = confirm(
        `Are you sure you want to delete "${vehicle.name}"?`
    );

    if (!confirmed) return;

    vehicles = vehicles.filter(
        item => item.id !== id
    );

    if (activeVehicleId === id) {

        activeVehicleId = vehicles.length
            ? vehicles[0].id
            : null;

    }

    saveVehicles();

    renderGarage();

    showToast("Vehicle removed from your garage.");

}


// =========================================
// SET ACTIVE VEHICLE
// =========================================

function setActiveVehicle(id) {

    const exists = vehicles.some(
        vehicle => vehicle.id === id
    );

    if (!exists) return;

    activeVehicleId = id;

    saveVehicles();

    renderGarage();

    showToast("Active vehicle changed.");

}


// =========================================
// RENDER VEHICLE CARDS
// =========================================

function renderVehicleCards() {

    if (vehicles.length === 0) {

        vehicleGrid.style.display = "none";

        emptyState.style.display = "block";

        return;

    }

    vehicleGrid.style.display = "grid";

    emptyState.style.display = "none";


    vehicleGrid.innerHTML = vehicles.map(vehicle => {

        const selected = vehicle.id === activeVehicleId;

        const icon = getVehicleIcon(vehicle.type);

        const year = vehicle.year || "Year not specified";

        const tank = vehicle.tankCapacity !== null
            ? `${vehicle.tankCapacity} L`
            : "Not specified";

        const mileage = vehicle.baselineMileage !== null
            ? `${vehicle.baselineMileage} km/L`
            : "Not specified";


        return `

            <article class="vehicle-card ${selected ? "selected" : ""}">

                <div class="vehicle-card-header">

                    <div class="vehicle-icon">
                        <i data-lucide="${icon}"></i>
                    </div>

                    <div class="vehicle-actions">

                        <button
                            type="button"
                            data-action="edit"
                            data-id="${vehicle.id}"
                            aria-label="Edit ${escapeHTML(vehicle.name)}"
                            title="Edit vehicle"
                        >
                            <i data-lucide="pencil"></i>
                        </button>

                        <button
                            type="button"
                            class="delete"
                            data-action="delete"
                            data-id="${vehicle.id}"
                            aria-label="Delete ${escapeHTML(vehicle.name)}"
                            title="Delete vehicle"
                        >
                            <i data-lucide="trash-2"></i>
                        </button>

                    </div>

                </div>


                <h3 class="vehicle-name">
                    ${escapeHTML(vehicle.name)}
                </h3>

                <p class="vehicle-subtitle">
                    ${escapeHTML(vehicle.make)} ${escapeHTML(vehicle.model)}
                    · ${escapeHTML(year)}
                </p>


                <div class="vehicle-badges">

                    <span class="vehicle-badge">
                        ${escapeHTML(vehicle.type)}
                    </span>

                    <span class="vehicle-badge fuel">
                        ${escapeHTML(vehicle.fuelType)}
                    </span>

                </div>


                <div class="vehicle-divider"></div>


                <div class="vehicle-specs">

                    <div>
                        <span class="spec-label">TANK CAPACITY</span>
                        <span class="spec-value">${escapeHTML(tank)}</span>
                    </div>

                    <div>
                        <span class="spec-label">BASELINE MILEAGE</span>
                        <span class="spec-value">${escapeHTML(mileage)}</span>
                    </div>

                </div>


                ${
                    selected
                    ? `
                        <div class="selected-tag">
                            <i data-lucide="check-circle-2"></i>
                            ACTIVE VEHICLE
                        </div>
                    `
                    : `
                        <button
                            type="button"
                            class="secondary-button"
                            data-action="select"
                            data-id="${vehicle.id}"
                            style="width:100%; margin-top:20px;"
                        >
                            Select vehicle
                        </button>
                    `
                }

            </article>

        `;

    }).join("");


    if (window.lucide) {
        lucide.createIcons();
    }

}


// =========================================
// UPDATE SUMMARY & SWITCHER
// =========================================

function renderSummary() {

    const activeVehicle = getActiveVehicle();

    totalVehicles.textContent = String(vehicles.length).padStart(2, "0");

    vehicleCountLabel.textContent =
        `${vehicles.length} ${vehicles.length === 1 ? "VEHICLE" : "VEHICLES"}`;

    activeVehicleName.textContent = activeVehicle
        ? activeVehicle.name
        : "None selected";


    const uniqueFuelTypes = new Set(
        vehicles.map(vehicle => vehicle.fuelType)
    );

    fuelTypeCount.textContent =
        String(uniqueFuelTypes.size).padStart(2, "0");


    vehicleSwitcher.innerHTML = vehicles.length

        ? vehicles.map(vehicle => `

            <option
                value="${vehicle.id}"
                ${vehicle.id === activeVehicleId ? "selected" : ""}
            >
                ${escapeHTML(vehicle.name)}
            </option>

        `).join("")

        : '<option value="">No vehicle selected</option>';

}


// =========================================
// MAIN RENDER FUNCTION
// =========================================

function renderGarage() {

    // Repair an invalid active vehicle reference.
    if (!vehicles.some(vehicle => vehicle.id === activeVehicleId)) {

        activeVehicleId = vehicles.length
            ? vehicles[0].id
            : null;

    }

    renderVehicleCards();

    renderSummary();

    saveVehicles();

}


// =========================================
// TOAST NOTIFICATIONS
// =========================================

function showToast(message) {

    toastMessage.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 3000);

}


// =========================================
// EVENT LISTENERS
// =========================================

addVehicleButton.addEventListener("click", () => openModal());

emptyAddButton.addEventListener("click", () => openModal());

mobileAddButton.addEventListener("click", () => openModal());

closeModalButton.addEventListener("click", closeModal);

cancelButton.addEventListener("click", closeModal);


vehicleModal.addEventListener("click", event => {

    if (event.target === vehicleModal) {
        closeModal();
    }

});


document.addEventListener("keydown", event => {

    if (event.key === "Escape" && vehicleModal.classList.contains("show")) {
        closeModal();
    }

});


vehicleGrid.addEventListener("click", event => {

    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = button.dataset.id;

    const action = button.dataset.action;

    if (action === "edit") {

        const vehicle = vehicles.find(item => item.id === id);

        if (vehicle) openModal(vehicle);

    }

    if (action === "delete") {

        deleteVehicle(id);

    }

    if (action === "select") {

        setActiveVehicle(id);

    }

});


vehicleSwitcher.addEventListener("change", event => {

    setActiveVehicle(event.target.value);

});


// =========================================
// THEME MANAGEMENT
// =========================================

const themeButton = document.getElementById("themeButton");


function applyTheme(theme) {

    document.body.classList.toggle(
        "light-theme",
        theme === "light"
    );

    localStorage.setItem(THEME_KEY, theme);

}


const savedTheme = localStorage.getItem(THEME_KEY) || "dark";

applyTheme(savedTheme);


themeButton.addEventListener("click", () => {

    const currentTheme = document.body.classList.contains("light-theme")
        ? "light"
        : "dark";

    applyTheme(currentTheme === "dark" ? "light" : "dark");

});


// =========================================
// INITIALIZE APPLICATION
// =========================================

renderGarage();

if (window.lucide) {
    lucide.createIcons();
}

console.log("MileageLab initialized successfully.");
