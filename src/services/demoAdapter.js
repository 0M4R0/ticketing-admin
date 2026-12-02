// All sample records and mutations live here. This adapter never calls the live API.
const demoUsers = [
  {
    id: "demo-user-001",
    name: "Amelia Santiago",
    email: "amelia.santiago@example.test",
    role: "user",
    status: "active",
    lastSignedInAt: "2026-11-29T14:24:00.000Z",
    phone: "+1 809 555 0142",
    createdAt: "2026-04-08T13:10:00.000Z",
  },
  {
    id: "demo-user-002",
    name: "Luis Moreno",
    email: "luis.moreno@example.test",
    role: "organizador",
    status: "banned",
    lastSignedInAt: "2026-11-18T09:40:00.000Z",
    phone: null,
    createdAt: "2026-02-12T11:00:00.000Z",
  },
  {
    id: "demo-user-003",
    name: "Nadia Pérez",
    email: "nadia.perez@example.test",
    role: "user",
    status: "active",
    lastSignedInAt: null,
    phone: "+1 829 555 0103",
    createdAt: "2026-10-03T17:32:00.000Z",
  },
];

const demoOrders = [
  {
    id: "DEMO-ORD-24018",
    userId: demoUsers[0].id,
    userName: demoUsers[0].name,
    eventId: "demo-event-001",
    eventTitle: "Santo Domingo Jazz Night",
    status: "paid",
    totalCents: 12500,
    createdAt: "2026-11-28T18:45:00.000Z",
    itemSummary: "2 × General admission",
  },
  {
    id: "DEMO-ORD-23994",
    userId: demoUsers[1].id,
    userName: demoUsers[1].name,
    eventId: "demo-event-002",
    eventTitle: "Caribbean Food Festival",
    status: "pending",
    totalCents: 8000,
    createdAt: "2026-11-26T12:18:00.000Z",
    itemSummary: "2 × Weekend pass",
  },
  {
    id: "DEMO-ORD-23866",
    userId: demoUsers[2].id,
    userName: demoUsers[2].name,
    eventId: "demo-event-001",
    eventTitle: "Santo Domingo Jazz Night",
    status: "cancelled",
    totalCents: 6250,
    createdAt: "2026-11-20T16:02:00.000Z",
    itemSummary: "1 × General admission",
  },
];

let demoEventTypes = [
  { id: "demo-type-music", name: "Music", description: "Live music" },
  { id: "demo-type-food", name: "Food & drink", description: "Food events" },
  { id: "demo-type-theatre", name: "Theatre", description: "Stage performances" },
];

let demoPlaces = [
  {
    id: "demo-place-hall",
    name: "Colonial Hall",
    city: "Santo Domingo",
    address: "Calle Las Damas 10",
    capacity: 120,
  },
  {
    id: "demo-place-plaza",
    name: "Plaza Verde",
    city: "Santo Domingo",
    address: "Av. Central 44",
    capacity: 500,
  },
];

let demoSeats = [
  { id: "demo-seat-1", placeId: "demo-place-hall", section: "A", row: "1", seatNumber: "1" },
  { id: "demo-seat-2", placeId: "demo-place-hall", section: "A", row: "1", seatNumber: "2" },
  { id: "demo-seat-3", placeId: "demo-place-hall", section: "A", row: "1", seatNumber: "3" },
];

let demoEvents = [
  {
    id: "demo-event-001",
    title: "Santo Domingo Jazz Night",
    description: "An evening of live jazz in the old city.",
    imageUrl: "",
    capacity: 120,
    startDate: "2026-12-19T23:00:00.000Z",
    finishDate: "2026-12-20T02:30:00.000Z",
    status: "published",
    place: { id: "demo-place-hall", name: "Colonial Hall", city: "Santo Domingo" },
    eventType: { id: "demo-type-music", name: "Music" },
    ticketTypes: [{ id: "demo-ticket-1", name: "General admission", admissionType: "no assigned seat", priceCents: 6250, totalQuantity: 120, description: "" }],
  },
  {
    id: "demo-event-002",
    title: "Caribbean Food Festival",
    description: "Local cooks, music, and family activities.",
    imageUrl: "",
    capacity: 500,
    startDate: "2027-01-23T15:00:00.000Z",
    finishDate: "2027-01-23T23:00:00.000Z",
    status: "published",
    place: { id: "demo-place-plaza", name: "Plaza Verde", city: "Santo Domingo" },
    eventType: { id: "demo-type-food", name: "Food & drink" },
    ticketTypes: [{ id: "demo-ticket-2", name: "Weekend pass", admissionType: "no assigned seat", priceCents: 4000, totalQuantity: 500, description: "" }],
  },
  {
    id: "demo-event-003",
    title: "Winter Strings Showcase",
    description: "A chamber music performance.",
    imageUrl: "",
    capacity: 90,
    startDate: "2027-02-14T23:30:00.000Z",
    finishDate: "2027-02-15T01:30:00.000Z",
    status: "draft",
    place: { id: "demo-place-hall", name: "Colonial Hall", city: "Santo Domingo" },
    eventType: { id: "demo-type-music", name: "Music" },
    ticketTypes: [],
  },
];

const wait = () => new Promise((resolve) => setTimeout(resolve, 180));
const clone = (value) => structuredClone(value);

export const demoAdapter = {
  async listUsers() {
    await wait();
    return clone(demoUsers);
  },
  async getUser(id) {
    await wait();
    const user = demoUsers.find((candidate) => candidate.id === id);
    return user ? clone(user) : null;
  },
  async getLastOrder(userId) {
    await wait();
    const order = demoOrders.find((candidate) => candidate.userId === userId);
    return order ? clone(order) : null;
  },
  async setUserStatus(id, status, reason) {
    await wait();
    const user = demoUsers.find((candidate) => candidate.id === id);
    if (!user) throw new Error("Demo user not found.");
    user.status = status;
    if (status === "banned") user.banReason = reason || "";
    else delete user.banReason;
    return clone(user);
  },
  async listOrders() {
    await wait();
    return clone(demoOrders);
  },
  async listEvents() {
    await wait();
    return clone(demoEvents);
  },
  async listEventTypes() {
    await wait();
    return clone([...demoEventTypes].sort((a, b) => a.name.localeCompare(b.name)));
  },
  async getEventType(id) {
    await wait();
    const eventType = demoEventTypes.find((candidate) => candidate.id === id);
    if (!eventType) throw new Error("Demo event type not found.");
    return clone(eventType);
  },
  async createEventType(input) {
    await wait();
    if (demoEventTypes.some((candidate) => candidate.name.toLocaleLowerCase() === input.name.toLocaleLowerCase())) {
      throw new Error("An event type with this name already exists.");
    }
    const now = new Date().toISOString();
    const eventType = {
      id: `demo-type-${crypto.randomUUID()}`,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      createdAt: now,
      updatedAt: now,
    };
    demoEventTypes = [...demoEventTypes, eventType];
    return clone(eventType);
  },
  async listPlaces() {
    await wait();
    return clone(demoPlaces);
  },
  async createPlace(input) {
    await wait();
    const place = { id: `demo-place-${crypto.randomUUID()}`, ...input };
    demoPlaces = [place, ...demoPlaces];
    return clone(place);
  },
  async createSeats(placeId, seats) {
    await wait();
    if (!demoPlaces.some((place) => place.id === placeId)) throw new Error("Demo venue not found.");
    const created = seats.map((seat) => ({ id: `demo-seat-${crypto.randomUUID()}`, placeId, ...seat }));
    demoSeats = [...created, ...demoSeats];
    return clone(created);
  },
  async listSeats(placeId) {
    await wait();
    return clone(demoSeats.filter((seat) => seat.placeId === placeId));
  },
  async createEvent(input) {
    await wait();
    const place = demoPlaces.find((candidate) => candidate.id === input.placeId);
    const eventType = demoEventTypes.find((candidate) => candidate.id === input.eventTypeId);
    if (!place || !eventType) throw new Error("Choose a demo venue and event type.");
    const event = {
      ...input,
      id: `demo-event-${crypto.randomUUID()}`,
      status: "draft",
      createdAt: new Date().toISOString(),
      place: { id: place.id, name: place.name, city: place.city || "" },
      eventType: { id: eventType.id, name: eventType.name },
      ticketTypes: [],
    };
    demoEvents = [event, ...demoEvents];
    return clone(event);
  },
  async updateEvent(id, input) {
    await wait();
    const event = demoEvents.find((candidate) => candidate.id === id);
    if (!event) throw new Error("Demo event not found.");
    Object.assign(event, input);
    return clone(event);
  },
  async publishEvent(id) {
    await wait();
    const event = demoEvents.find((candidate) => candidate.id === id);
    if (!event) throw new Error("Demo event not found.");
    event.status = "published";
    return clone(event);
  },
  async setEventStatus(id, status) {
    await wait();
    const event = demoEvents.find((candidate) => candidate.id === id);
    if (!event) throw new Error("Demo event not found.");
    if (!["draft", "published", "cancelled"].includes(status)) throw new Error("Unsupported demo event status.");
    event.status = status;
    return clone(event);
  },
  async createTicketType(eventId, input) {
    await wait();
    const event = demoEvents.find((candidate) => candidate.id === eventId);
    if (!event) throw new Error("Demo event not found.");
    const ticketType = { ...input, id: `demo-ticket-${crypto.randomUUID()}` };
    event.ticketTypes = [...(event.ticketTypes || []), ticketType];
    return clone(ticketType);
  },
};
