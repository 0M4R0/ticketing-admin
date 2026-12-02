import { useCallback, useEffect, useMemo, useState } from "react";
import { demoAdapter } from "../services/demoAdapter.js";
import { formatApiError } from "../services/apiClient.js";
import { formatDate, formatMoney, toIsoDateTime } from "../utils/format.js";

const emptyEvent = { title: "", description: "", imageUrl: "", startDate: "", finishDate: "", capacity: "", placeId: "", eventTypeId: "" };
const emptyPlace = { name: "", address: "", city: "", capacity: "" };
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function EventStatus({ status }) {
  return <span className={`tag status-${String(status || "unknown").toLowerCase()}`}>{status || "unknown"}</span>;
}

export default function EventsPanel({ demo, request }) {
  const [events, setEvents] = useState([]);
  const [eventTypes, setEventTypes] = useState([]);
  const [places, setPlaces] = useState([]);
  const [seatsByPlace, setSeatsByPlace] = useState({});
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [typeError, setTypeError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [placeForm, setPlaceForm] = useState(emptyPlace);
  const [createNewVenue, setCreateNewVenue] = useState(!demo);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showTypeDialog, setShowTypeDialog] = useState(false);
  const [typeForm, setTypeForm] = useState({ name: "", description: "" });
  const [typeMessage, setTypeMessage] = useState(null);
  const [typeBusy, setTypeBusy] = useState(false);
  const [typeDetailId, setTypeDetailId] = useState("");
  const [typeDetails, setTypeDetails] = useState(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [selectedSeatPlace, setSelectedSeatPlace] = useState("");
  const [seatLines, setSeatLines] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState(null);
  const [tierEvent, setTierEvent] = useState(null);
  const [editEvent, setEditEvent] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    setTypeError("");
    if (demo) {
      Promise.all([demoAdapter.listEvents(), demoAdapter.listEventTypes(), demoAdapter.listPlaces()])
        .then(([nextEvents, nextTypes, nextPlaces]) => {
          if (!active) return;
          setEvents(nextEvents);
          setEventTypes(nextTypes);
          setPlaces(nextPlaces);
          setEventForm((current) => ({ ...current, placeId: current.placeId || nextPlaces[0]?.id || "", eventTypeId: current.eventTypeId || nextTypes[0]?.id || "" }));
          setSelectedSeatPlace((current) => current || nextPlaces[0]?.id || "");
        })
        .catch((error) => { if (active) setLoadError(formatApiError(error)); })
        .finally(() => { if (active) setLoading(false); });
    } else {
      setPlaces([]);
      Promise.allSettled([
        request("/event-types"),
        request("/events?page=1&pageSize=100"),
      ]).then(([typesResult, eventsResult]) => {
        if (!active) return;
        if (typesResult.status === "fulfilled") {
          setEventTypes(typesResult.value.eventTypes || []);
          setEventForm((current) => ({ ...current, eventTypeId: current.eventTypeId || typesResult.value.eventTypes?.[0]?.id || "" }));
        } else setTypeError(formatApiError(typesResult.reason));
        if (eventsResult.status === "fulfilled") setEvents(eventsResult.value.events || []);
        else setLoadError(formatApiError(eventsResult.reason));
      }).finally(() => { if (active) setLoading(false); });
    }
    return () => { active = false; };
  }, [demo, request, reloadKey]);

  useEffect(() => {
    if (!showCreateDialog && !showTypeDialog && !tierEvent) return undefined;
    const closeOnEscape = (event) => {
      if (event.key !== "Escape") return;
      if (showCreateDialog) setShowCreateDialog(false);
      else if (showTypeDialog) setShowTypeDialog(false);
      else setTierEvent(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [showCreateDialog, showTypeDialog, tierEvent]);

  const filteredEvents = useMemo(() => events.filter((event) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [event.title, event.place?.name, event.eventType?.name].some((value) => String(value || "").toLowerCase().includes(query));
    const matchesStatus = statusFilter === "all" || event.status === statusFilter;
    return matchesSearch && matchesStatus;
  }), [events, search, statusFilter]);

  function updateEventForm(name, value) { setEventForm((current) => ({ ...current, [name]: value })); }
  function updatePlaceForm(name, value) {
    setPlaceForm((current) => ({ ...current, [name]: value }));
    setEventForm((current) => ({ ...current, placeId: "" }));
  }

  async function createEventType(event) {
    event.preventDefault();
    const name = typeForm.name.trim();
    const description = typeForm.description.trim();
    if (!name) { setTypeMessage({ type: "error", text: "Enter an event type name." }); return; }
    if (name.length > 100) { setTypeMessage({ type: "error", text: "The event type name must be 100 characters or fewer." }); return; }
    if (description.length > 2000) { setTypeMessage({ type: "error", text: "The description must be 2,000 characters or fewer." }); return; }

    setTypeBusy(true);
    setTypeMessage(null);
    try {
      const input = { name, description: description || null };
      const created = demo
        ? await demoAdapter.createEventType(input)
        : (await request("/event-types", { method: "POST", body: input })).eventType;
      setEventTypes((current) => [...current.filter((item) => item.id !== created.id), created].sort((a, b) => a.name.localeCompare(b.name)));
      setTypeError("");
      setEventForm((current) => ({ ...current, eventTypeId: created.id }));
      setTypeForm({ name: "", description: "" });
      setTypeMessage({ type: "success", text: `Event type “${created.name}” created and selected for the event form.` });
    } catch (error) {
      setTypeMessage({ type: "error", text: formatApiError(error) });
    } finally {
      setTypeBusy(false);
    }
  }

  async function showEventTypeDetails(type) {
    if (typeDetailId === type.id) {
      setTypeDetailId("");
      setTypeDetails(null);
      return;
    }
    setTypeDetailId(type.id);
    setTypeDetails(null);
    setTypeMessage(null);
    setDetailBusy(true);
    try {
      const result = demo
        ? await demoAdapter.getEventType(type.id)
        : (await request(`/event-types/${encodeURIComponent(type.id)}`)).eventType;
      setTypeDetails(result);
    } catch (error) {
      setTypeMessage({ type: "error", text: formatApiError(error) });
    } finally {
      setDetailBusy(false);
    }
  }

  const loadSeats = useCallback(async (placeId) => {
    if (!placeId) return [];
    if (!demo) return seatsByPlace[placeId] || [];
    if (seatsByPlace[placeId]) return seatsByPlace[placeId];
    try {
      const result = await demoAdapter.listSeats(placeId);
      setSeatsByPlace((current) => ({ ...current, [placeId]: result }));
      return result;
    } catch { return []; }
  }, [demo, seatsByPlace]);

  async function createPlace(event) {
    event?.preventDefault?.();
    const capacity = placeForm.capacity === "" ? undefined : Number(placeForm.capacity);
    if (!placeForm.name.trim()) {
      setMessage({ type: "error", text: "Enter a venue name before creating it." });
      return;
    }
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) {
      setMessage({ type: "error", text: "Venue capacity must be a whole number greater than zero." });
      return;
    }
    setBusy("place"); setMessage(null);
    try {
      const input = { name: placeForm.name.trim(), address: placeForm.address.trim() || null, city: placeForm.city.trim() || null, ...(capacity === undefined ? {} : { capacity }) };
      const result = demo ? await demoAdapter.createPlace(input) : (await request("/places", { method: "POST", body: input })).place;
      setPlaces((current) => [result, ...current.filter((place) => place.id !== result.id)]);
      setEventForm((current) => ({ ...current, placeId: result.id }));
      setSelectedSeatPlace(result.id);
      setPlaceForm(emptyPlace);
      setCreateNewVenue(false);
      setMessage({ type: "success", text: `Venue “${result.name}” created and selected.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function createSeats(event) {
    event.preventDefault();
    if (!selectedSeatPlace) return;
    const seats = seatLines.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => line.split(",").map((part) => part.trim()));
    if (!seats.length || seats.some((parts) => parts.length !== 3 || parts.some((part) => !part))) {
      setMessage({ type: "error", text: "Enter at least one seat as section,row,seat number on each line." });
      return;
    }
    if (seats.length > 5000) { setMessage({ type: "error", text: "The API accepts up to 5,000 seats per request." }); return; }
    const payload = seats.map(([section, row, seatNumber]) => ({ section, row, seatNumber }));
    setBusy("seats"); setMessage(null);
    try {
      const created = demo ? await demoAdapter.createSeats(selectedSeatPlace, payload) : (await request(`/places/${encodeURIComponent(selectedSeatPlace)}/seats`, { method: "POST", body: { seats: payload } })).seats;
      setSeatsByPlace((current) => ({ ...current, [selectedSeatPlace]: [...(current[selectedSeatPlace] || []), ...created] }));
      setSeatLines("");
      setMessage({ type: "success", text: `${created.length} seat${created.length === 1 ? "" : "s"} added. Their returned IDs are available for numbered ticket tiers.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function createEvent(event) {
    event.preventDefault();
    setMessage(null);
    let placeId = eventForm.placeId.trim();
    const eventTypeId = eventForm.eventTypeId.trim();
    const title = eventForm.title.trim();
    if (!title) { setMessage({ type: "error", text: "Enter an event title." }); return; }
    if (title.length > 200) { setMessage({ type: "error", text: "The event title must be 200 characters or fewer." }); return; }
    if (!eventTypeId) { setMessage({ type: "error", text: "Select an event type or enter an event type UUID." }); return; }
    if (!demo && !UUID_PATTERN.test(eventTypeId)) { setMessage({ type: "error", text: "The event type ID must be a valid UUID. Reload the event types and select one from the list." }); return; }
    const startTimestamp = Date.parse(eventForm.startDate);
    const finishTimestamp = Date.parse(eventForm.finishDate);
    if (!Number.isFinite(startTimestamp) || !Number.isFinite(finishTimestamp)) { setMessage({ type: "error", text: "Enter a valid start date and end date." }); return; }
    if (finishTimestamp < startTimestamp) { setMessage({ type: "error", text: "The end date must be the same as or later than the start date." }); return; }
    const capacity = eventForm.capacity === "" ? undefined : Number(eventForm.capacity);
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) { setMessage({ type: "error", text: "Event capacity must be a whole number greater than zero." }); return; }
    let imageUrl = eventForm.imageUrl.trim();
    if (imageUrl.length > 2000) { setMessage({ type: "error", text: "The image URL must be 2,000 characters or fewer." }); return; }
    if (imageUrl) { try { new URL(imageUrl); } catch { setMessage({ type: "error", text: "Enter a complete image URL, including https://." }); return; } }
    setBusy("event");
    try {
      if (createNewVenue && !placeId) {
        if (!placeForm.name.trim()) {
          setMessage({ type: "error", text: "Enter a venue name, or switch to an existing venue." });
          setBusy("");
          return;
        }
        const venueCapacity = placeForm.capacity === "" ? undefined : Number(placeForm.capacity);
        if (venueCapacity !== undefined && (!Number.isInteger(venueCapacity) || venueCapacity < 1)) {
          setMessage({ type: "error", text: "Venue capacity must be a whole number greater than zero." });
          setBusy("");
          return;
        }
        const placeInput = {
          name: placeForm.name.trim(),
          address: placeForm.address.trim() || null,
          city: placeForm.city.trim() || null,
          ...(venueCapacity === undefined ? {} : { capacity: venueCapacity }),
        };
        const createdPlace = demo
          ? await demoAdapter.createPlace(placeInput)
          : (await request("/places", { method: "POST", body: placeInput })).place;
        placeId = createdPlace.id;
        setPlaces((current) => [createdPlace, ...current.filter((place) => place.id !== createdPlace.id)]);
        setEventForm((current) => ({ ...current, placeId }));
        setSelectedSeatPlace(placeId);
        setPlaceForm(emptyPlace);
        setCreateNewVenue(false);
      }
      if (!placeId) {
        setMessage({ type: "error", text: "Select a venue, create one, or enter an existing venue UUID." });
        setBusy("");
        return;
      }
      if (!demo && !UUID_PATTERN.test(placeId)) {
        setMessage({ type: "error", text: "The existing venue ID must be a valid UUID." });
        setBusy("");
        return;
      }
      const body = {
        title,
        description: eventForm.description.trim() || null,
        imageUrl: imageUrl || null,
        startDate: toIsoDateTime(eventForm.startDate),
        finishDate: toIsoDateTime(eventForm.finishDate),
        placeId,
        eventTypeId,
        ...(capacity === undefined ? {} : { capacity }),
      };
      const created = demo ? await demoAdapter.createEvent(body) : (await request("/events", { method: "POST", body })).event;
      setEvents((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      setEventForm((current) => ({ ...emptyEvent, placeId: current.placeId, eventTypeId: current.eventTypeId }));
      setShowCreateDialog(false);
      setMessage({ type: "success", text: `Draft “${created.title}” created. Add ticket tiers, then publish it when ready.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function publishEvent(event) {
    setBusy(`publish-${event.id}`); setMessage(null);
    try {
      const updated = demo ? await demoAdapter.publishEvent(event.id) : (await request(`/events/${encodeURIComponent(event.id)}/publish`, { method: "POST" })).event;
      setEvents((current) => current.map((item) => item.id === event.id ? { ...item, ...updated } : item));
      setMessage({ type: "success", text: `“${event.title}” is published.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function changeDemoStatus(event, status) {
    if (!demo) return;
    if (status === "cancelled" && !window.confirm(`Cancel “${event.title}” in the demo preview?`)) return;
    setBusy(`status-${event.id}`); setMessage(null);
    try {
      const updated = await demoAdapter.setEventStatus(event.id, status);
      setEvents((current) => current.map((item) => item.id === event.id ? { ...item, ...updated } : item));
      setMessage({ type: "success", text: `“${event.title}” status changed to ${status}.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function saveEdit(event) {
    const title = editEvent.title.trim();
    if (!title) { setMessage({ type: "error", text: "Event title is required." }); return; }
    setBusy(`edit-${event.id}`); setMessage(null);
    try {
      const body = { title, description: editEvent.description.trim() || null };
      const updated = demo ? await demoAdapter.updateEvent(event.id, body) : (await request(`/events/${encodeURIComponent(event.id)}`, { method: "PATCH", body })).event;
      setEvents((current) => current.map((item) => item.id === event.id ? { ...item, ...updated } : item));
      setEditEvent(null);
      setMessage({ type: "success", text: `“${updated.title || title}” updated.` });
    } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); }
    finally { setBusy(""); }
  }

  async function addTier(event, body) {
    const created = demo ? await demoAdapter.createTicketType(event.id, body) : (await request(`/events/${encodeURIComponent(event.id)}/ticket-types`, { method: "POST", body })).ticketType;
    setEvents((current) => current.map((item) => item.id === event.id ? { ...item, ticketTypes: [...(item.ticketTypes || []), created] } : item));
    setTierEvent(null);
    setMessage({ type: "success", text: `Ticket tier “${created.name}” added.` });
  }

  return (
    <>
      <section className="section-intro events-intro">
        <div><h2>Event catalog</h2><p className="muted">Browse published events and drafts created in this session.</p></div>
        <div className="section-actions"><span className={`tag ${demo ? "demo-tag" : "live-tag"}`}>{demo ? "DEMO CATALOG" : "LIVE API"}</span><button className="button secondary" type="button" onClick={() => { setTypeMessage(null); setShowTypeDialog(true); }}>Event types</button><button className="button primary" type="button" onClick={() => { setShowCreateDialog(true); setMessage(null); }}>Create event</button></div>
      </section>
      {!demo && <div className="notice info"><span><strong>Live API limits:</strong> only published events can be listed. Drafts created here stay visible for this session. The API can publish drafts, but it has no cancellation or general status-update route, and no places or seats list.</span></div>}
      {message && !showCreateDialog && <div className={`notice ${message.type}`} role={message.type === "error" ? "alert" : "status"}><span>{message.text}</span><button className="notice-close" onClick={() => setMessage(null)} aria-label="Dismiss message">×</button></div>}

      <EventList
        demo={demo}
        events={filteredEvents}
        loading={loading}
        loadError={loadError}
        search={search}
        statusFilter={statusFilter}
        setSearch={setSearch}
        setStatusFilter={setStatusFilter}
        setTierEvent={setTierEvent}
        publishEvent={publishEvent}
        changeDemoStatus={changeDemoStatus}
        setReloadKey={setReloadKey}
        busy={busy}
        editEvent={editEvent}
        setEditEvent={setEditEvent}
        saveEdit={saveEdit}
      />

      {showTypeDialog && <div className="dialog-backdrop">
        <section className="confirm-dialog event-type-dialog" role="dialog" aria-modal="true" aria-labelledby="event-types-title">
          <div className="dialog-header"><div><p className="eyebrow">EVENT CATALOG</p><h2 id="event-types-title">Event types</h2><p className="muted">Add categories such as concerts, festivals, or theatre.</p></div><button className="icon-button" type="button" onClick={() => setShowTypeDialog(false)} aria-label="Close event types">×</button></div>
          {typeMessage && <div className={`notice ${typeMessage.type}`} role={typeMessage.type === "error" ? "alert" : "status"}><span>{typeMessage.text}</span><button className="notice-close" type="button" onClick={() => setTypeMessage(null)} aria-label="Dismiss message">×</button></div>}
          <form className="event-type-form" onSubmit={createEventType}>
            <label>Name<input autoFocus required maxLength="100" value={typeForm.name} onChange={(event) => setTypeForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Concert" /></label>
            <label>Description <span className="muted">(optional)</span><textarea rows="2" maxLength="2000" value={typeForm.description} onChange={(event) => setTypeForm((current) => ({ ...current, description: event.target.value }))} placeholder="A short description" /></label>
            <button className="button primary" type="submit" disabled={typeBusy}>{typeBusy ? "Creating…" : "Create event type"}</button>
          </form>
          <section className="event-type-catalog" aria-label="Available event types">
            <div className="panel-heading"><div><h3>Available types</h3><p className="muted">{eventTypes.length} type{eventTypes.length === 1 ? "" : "s"}</p></div></div>
            {typeError ? <div className="panel-state error-state" role="alert">Could not load event types: {typeError}</div> : loading && eventTypes.length === 0 ? <div className="panel-state" role="status">Loading event types…</div> : eventTypes.length === 0 ? <div className="panel-state empty-state">No event types yet. Create the first one above.</div> : <ul className="event-type-list">{eventTypes.map((type) => <li key={type.id}>
              <div className="event-type-row"><div><strong>{type.name}</strong><p>{type.description || "No description"}</p></div><button className="button small secondary" type="button" onClick={() => showEventTypeDetails(type)} disabled={detailBusy}>{detailBusy && typeDetailId === type.id ? "Loading…" : typeDetailId === type.id ? "Hide details" : "Details"}</button></div>
              {typeDetailId === type.id && <div className="event-type-detail" aria-live="polite">{typeDetails ? <><span><strong>Name</strong>{typeDetails.name}</span><span><strong>Description</strong>{typeDetails.description || "None"}</span>{typeDetails.createdAt && <span><strong>Created</strong>{formatDate(typeDetails.createdAt)}</span>}{typeDetails.updatedAt && <span><strong>Updated</strong>{formatDate(typeDetails.updatedAt)}</span>}</> : detailBusy ? "Loading details…" : "Details unavailable."}</div>}
            </li>)}</ul>}
          </section>
        </section>
      </div>}

      {showCreateDialog && <div className="dialog-backdrop">
        <section className="confirm-dialog event-create-dialog" role="dialog" aria-modal="true" aria-labelledby="create-event-title">
          <div className="dialog-header"><div><p className="eyebrow">NEW EVENT · DRAFT</p><h2 id="create-event-title">Create an event</h2><p className="muted">Add the basic details now. You can add ticket tiers from the event list.</p></div><button className="icon-button" type="button" onClick={() => setShowCreateDialog(false)} aria-label="Close create event dialog">×</button></div>
          {message && <div className={`notice ${message.type}`} role={message.type === "error" ? "alert" : "status"}><span>{message.text}</span><button className="notice-close" onClick={() => setMessage(null)} aria-label="Dismiss message">×</button></div>}
          <section className="panel create-event-panel">
            <form className="event-form" onSubmit={createEvent}>
              <div className="form-grid two-col">
                <label>Title<input autoFocus maxLength="200" value={eventForm.title} onChange={(e) => updateEventForm("title", e.target.value)} required placeholder="Event title" /></label>
                <label>Event type{eventTypes.length ? <select value={eventForm.eventTypeId} onChange={(e) => updateEventForm("eventTypeId", e.target.value)} required><option value="">Choose a type</option>{eventTypes.map((type) => <option value={type.id} key={type.id}>{type.name}</option>)}</select> : <input value={eventForm.eventTypeId} onChange={(e) => updateEventForm("eventTypeId", e.target.value)} required placeholder="Event type UUID" />}</label>
                <label>Start date and time<input type="datetime-local" value={eventForm.startDate} onChange={(e) => updateEventForm("startDate", e.target.value)} required /></label>
                <label>End date and time<input type="datetime-local" value={eventForm.finishDate} onChange={(e) => updateEventForm("finishDate", e.target.value)} required /></label>
                <div className="venue-workflow full-span">
                  <div className="venue-mode-toggle" role="group" aria-label="Choose how to set the event venue">
                    <button className={`button small ${createNewVenue ? "primary" : "secondary"}`} type="button" aria-pressed={createNewVenue} onClick={() => { setCreateNewVenue(true); updateEventForm("placeId", ""); }}>Create a new venue</button>
                    <button className={`button small ${!createNewVenue ? "primary" : "secondary"}`} type="button" aria-pressed={!createNewVenue} onClick={() => { setCreateNewVenue(false); if (!eventForm.placeId && places.length) updateEventForm("placeId", places[0].id); }}>Use an existing venue</button>
                  </div>
                  {createNewVenue ? <div className="venue-create-fields">
                    <p className="field-hint">Enter the venue details. It will be created automatically with the event, or create it now to add seats first. If the event save fails, the venue stays selected for retry.</p>
                    <div className="form-grid two-col">
                      <label>Venue name<input required maxLength="200" value={placeForm.name} onChange={(e) => updatePlaceForm("name", e.target.value)} placeholder="e.g. Colonial Hall" /></label>
                      <label>Venue capacity <span className="muted">(optional)</span><input type="number" min="1" step="1" value={placeForm.capacity} onChange={(e) => updatePlaceForm("capacity", e.target.value)} placeholder="e.g. 250" /></label>
                      <label>Address <span className="muted">(optional)</span><input maxLength="500" value={placeForm.address} onChange={(e) => updatePlaceForm("address", e.target.value)} /></label>
                      <label>City <span className="muted">(optional)</span><input maxLength="120" value={placeForm.city} onChange={(e) => updatePlaceForm("city", e.target.value)} /></label>
                    </div>
                    <button className="button secondary venue-create-now" type="button" onClick={() => createPlace()} disabled={busy === "place" || busy === "event"}>{busy === "place" ? "Creating venue…" : "Create venue now"}</button>
                  </div> : <div className="form-grid two-col">
                    {places.length ? <label>Venue<select value={eventForm.placeId} onChange={(e) => updateEventForm("placeId", e.target.value)} required><option value="">Choose a venue</option>{places.map((place) => <option key={place.id} value={place.id}>{place.name}{place.city ? ` · ${place.city}` : ""}</option>)}</select></label> : <label>Existing venue UUID<input value={eventForm.placeId} onChange={(e) => updateEventForm("placeId", e.target.value)} required placeholder="Paste a known place UUID" autoComplete="off" spellCheck="false" /></label>}
                    {places.length > 0 && <label>Existing venue UUID <span className="muted">(optional)</span><input value={places.some((place) => place.id === eventForm.placeId) ? "" : eventForm.placeId} onChange={(e) => updateEventForm("placeId", e.target.value)} placeholder="Paste a known place UUID" autoComplete="off" spellCheck="false" /></label>}
                    {!demo && places.length === 0 && <p className="field-hint">The API cannot list existing venues. Create one or enter its UUID.</p>}
                  </div>}
                </div>
                <label>Event capacity <span className="muted">(optional)</span><input type="number" min="1" step="1" value={eventForm.capacity} onChange={(e) => updateEventForm("capacity", e.target.value)} placeholder="e.g. 250" /></label>
                <label className="full-span">Description<textarea rows="3" maxLength="10000" value={eventForm.description} onChange={(e) => updateEventForm("description", e.target.value)} placeholder="A short description" /></label>
                <label className="full-span">Image URL<input type="url" maxLength="2000" value={eventForm.imageUrl} onChange={(e) => updateEventForm("imageUrl", e.target.value)} placeholder="https://example.com/image.jpg" /></label>
              </div>
              {typeError && <p className="form-error" role="alert">Could not load event types: {typeError}</p>}
              <div className="form-actions"><button className="button secondary" type="button" onClick={() => setShowCreateDialog(false)}>Close</button><button className="button primary" type="submit" disabled={busy === "event" || busy === "place" || loading}>{busy === "event" ? "Creating event…" : "Create draft event"}</button></div>
            </form>
          </section>
          {places.length > 0 && <section className="panel seat-panel">
            <div className="panel-heading"><div><h2>Numbered seats</h2><p className="muted">Create seats now or add them to a numbered tier later.</p></div></div>
            <form className="seat-create-form" onSubmit={createSeats}>
              <label>Venue<select value={selectedSeatPlace} onChange={(e) => setSelectedSeatPlace(e.target.value)}>{places.map((place) => <option value={place.id} key={place.id}>{place.name}{place.city ? ` · ${place.city}` : ""}</option>)}</select></label>
              <label>Seats<textarea rows="2" value={seatLines} onChange={(e) => setSeatLines(e.target.value)} placeholder={"Balcony, A, 1\nBalcony, A, 2"} /></label>
              <button className="button secondary" type="submit" disabled={!selectedSeatPlace || busy === "seats"}>{busy === "seats" ? "Adding…" : "Create seats"}</button>
            </form>
            <p className="tiny muted seat-example">One seat per line: <code>section, row, number</code>. <code>Balcony, A, 1</code> creates section “Balcony”, row “A”, seat “1”.</p>
          </section>}
        </section>
      </div>}

      {tierEvent && <TicketTierForm key={tierEvent.id} event={tierEvent} demo={demo} request={request} loadSeats={loadSeats} seatsByPlace={seatsByPlace} onCancel={() => setTierEvent(null)} onSubmit={async (body) => { setBusy(`tier-${tierEvent.id}`); setMessage(null); try { await addTier(tierEvent, body); } catch (error) { setMessage({ type: "error", text: formatApiError(error) }); } finally { setBusy(""); } }} busy={busy === `tier-${tierEvent.id}`} />}
    </>
  );
}

function EventList({ demo, events, loading, loadError, search, statusFilter, setSearch, setStatusFilter, setTierEvent, publishEvent, changeDemoStatus, setReloadKey, busy, editEvent, setEditEvent, saveEdit }) {
  return (
    <section className="panel events-list-panel">
      <div className="panel-heading"><div><h2>Events</h2><p className="muted">Published live events plus drafts created in this session.</p></div><span className="count-chip">{events.length} shown</span></div>
      <div className="list-filters"><label className="search-field"><span className="sr-only">Search events</span><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title, venue, type" /></label><label className="filter-label">Status<select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Drafts{!demo ? " (this session)" : ""}</option><option value="cancelled" disabled={!demo}>Cancelled{!demo ? " (demo only)" : ""}</option></select></label></div>
      {loading ? <div className="panel-state" role="status">Loading events…</div> : loadError && events.length === 0 ? <div className="panel-state error-state" role="alert">{loadError}<button className="button secondary" onClick={() => setReloadKey((current) => current + 1)}>Retry</button></div> : events.length === 0 ? <div className="panel-state empty-state"><span className="empty-icon" aria-hidden="true">▣</span><strong>No events match these filters</strong><span>Try a different search or create a draft event above.</span></div> : (
        <div className="event-cards">{events.map((event) => (
          <article className="event-card" key={event.id}>
            <div className="event-card-main">
              {event.imageUrl ? <img className="event-image" src={event.imageUrl} alt="" /> : <div className="event-image image-placeholder" aria-hidden="true">{event.eventType?.name?.slice(0, 1) || "E"}</div>}
              <div className="event-info"><div className="event-title-row"><h3>{event.title}</h3><EventStatus status={event.status} /></div><p className="muted event-meta">{event.eventType?.name || "Event type unavailable"} <span>·</span> {event.place?.name || "Venue unavailable"} {event.place?.city ? `· ${event.place.city}` : ""}</p><p className="event-date">{formatDate(event.startDate)} <span>to</span> {formatDate(event.finishDate)}</p>{event.capacity != null && <p className="tiny muted">Capacity: {event.capacity.toLocaleString()}</p>}</div>
              <div className="event-actions"><button className="button small secondary" type="button" onClick={() => setTierEvent(event)} disabled={event.status === "cancelled"}>Add ticket tier</button>{!demo && event.status === "draft" && <button className="button small primary" type="button" onClick={() => publishEvent(event)} disabled={busy === `publish-${event.id}`}>{busy === `publish-${event.id}` ? "Publishing…" : "Publish"}</button>}{demo ? <label className="event-status-control"><span className="sr-only">Change status for {event.title}</span><select aria-label={`Change status for ${event.title}`} value={event.status} onChange={(e) => changeDemoStatus(event, e.target.value)} disabled={busy === `status-${event.id}`}><option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option></select></label> : event.status === "published" && <button className="button small secondary" type="button" disabled title="The live API does not have an event cancellation endpoint">Cancel unavailable</button>}</div>
            </div>
            {event.ticketTypes?.length > 0 && <div className="tier-summary"><span className="eyebrow">TICKET TIERS</span>{event.ticketTypes.map((ticket) => <span className="tier-chip" key={ticket.id}>{ticket.name} <strong>{formatMoney(ticket.priceCents)}</strong> <small>{ticket.admissionType === "numbered seat" ? `${ticket.seatIds?.length || ticket.totalQuantity || 0} seats` : `${ticket.totalQuantity ?? 0} tickets`}</small></span>)}</div>}
            <details className="event-edit">
              <summary>Edit title or description</summary>
              <div className="edit-fields"><label>Title<input value={editEvent?.id === event.id ? editEvent.title : event.title} onChange={(e) => setEditEvent({ id: event.id, title: e.target.value, description: editEvent?.id === event.id ? editEvent.description : event.description || "" })} /></label><label>Description<textarea rows="2" value={editEvent?.id === event.id ? editEvent.description : event.description || ""} onChange={(e) => setEditEvent({ id: event.id, title: editEvent?.id === event.id ? editEvent.title : event.title, description: e.target.value })} /></label><button className="button small secondary" type="button" onClick={() => saveEdit(event)} disabled={busy === `edit-${event.id}`}>{busy === `edit-${event.id}` ? "Saving…" : "Save changes"}</button></div>
            </details>
          </article>
        ))}</div>
      )}
    </section>
  );
}

function TicketTierForm({ event, demo, request, loadSeats, seatsByPlace, onCancel, onSubmit, busy }) {
  const [admissionType, setAdmissionType] = useState("no assigned seat");
  const [form, setForm] = useState({ name: "", description: "", priceCents: "", totalQuantity: "", startOfSale: "", endOfSale: "" });
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [seats, setSeats] = useState(seatsByPlace[event.place?.id] || []);
  const [error, setError] = useState("");

  useEffect(() => {
    if (admissionType === "numbered seat" && event.place?.id) loadSeats(event.place.id).then(setSeats);
  }, [admissionType, event.place?.id, loadSeats]);

  function submit(eventObject) {
    eventObject.preventDefault();
    setError("");
    const priceCents = Number(form.priceCents);
    const totalQuantity = Number(form.totalQuantity);
    if (!Number.isInteger(priceCents) || priceCents < 0) { setError("Price must be a whole number of cents, zero or greater."); return; }
    if (admissionType === "no assigned seat" && (!Number.isInteger(totalQuantity) || totalQuantity < 0)) { setError("Quantity must be a whole number zero or greater."); return; }
    if (form.startOfSale && form.endOfSale && Date.parse(form.endOfSale) < Date.parse(form.startOfSale)) { setError("Sale end must be after sale start."); return; }
    if (admissionType === "numbered seat" && selectedSeats.length === 0) { setError("Select at least one returned seat ID for this tier."); return; }
    const common = { name: form.name.trim(), description: form.description.trim() || null, priceCents, ...(form.startOfSale ? { startOfSale: toIsoDateTime(form.startOfSale) } : {}), ...(form.endOfSale ? { endOfSale: toIsoDateTime(form.endOfSale) } : {}) };
    onSubmit(admissionType === "no assigned seat" ? { ...common, admissionType, totalQuantity } : { ...common, admissionType, seatIds: selectedSeats });
  }

  return (
    <div className="dialog-backdrop">
      <section className="confirm-dialog tier-dialog" role="dialog" aria-modal="true" aria-labelledby="tier-title">
        <div className="dialog-header"><div><p className="eyebrow">TICKET INVENTORY</p><h2 id="tier-title">Add ticket tier</h2><p className="muted">{event.title}</p></div><button className="icon-button" type="button" onClick={onCancel} aria-label="Close ticket tier form">×</button></div>
        <form className="stack-form" onSubmit={submit}>
          <label>Admission type<select value={admissionType} onChange={(e) => { setAdmissionType(e.target.value); setSelectedSeats([]); }}><option value="no assigned seat">General admission</option><option value="numbered seat">Numbered seats</option></select></label>
          <label>Tier name<input required maxLength="100" value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} placeholder="General admission" /></label>
          <label>Description<textarea rows="2" maxLength="2000" value={form.description} onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))} /></label>
          <div className="form-grid two-col"><label>Price (cents)<input required type="number" min="0" step="1" value={form.priceCents} onChange={(e) => setForm((current) => ({ ...current, priceCents: e.target.value }))} placeholder="6250" /><small className="field-hint">Stored as cents · {form.priceCents !== "" && Number.isInteger(Number(form.priceCents)) ? formatMoney(form.priceCents) : "$0.00"}</small></label>
            {admissionType === "no assigned seat" && <label>Quantity<input required type="number" min="0" step="1" value={form.totalQuantity} onChange={(e) => setForm((current) => ({ ...current, totalQuantity: e.target.value }))} /></label>}
            <label>Sale starts <span className="muted">(optional)</span><input type="datetime-local" value={form.startOfSale} onChange={(e) => setForm((current) => ({ ...current, startOfSale: e.target.value }))} /></label><label>Sale ends <span className="muted">(optional)</span><input type="datetime-local" value={form.endOfSale} onChange={(e) => setForm((current) => ({ ...current, endOfSale: e.target.value }))} /></label>
          </div>
          {admissionType === "numbered seat" && <fieldset className="seat-picker"><legend>Seat IDs for {event.place?.name || "event venue"}</legend>{seats.length ? <div className="seat-checkboxes">{seats.map((seat) => <label className="seat-option" key={seat.id}><input type="checkbox" checked={selectedSeats.includes(seat.id)} onChange={(e) => setSelectedSeats((current) => e.target.checked ? [...current, seat.id] : current.filter((id) => id !== seat.id))} /><span>{seat.section} · {seat.row} · {seat.seatNumber}</span><small>{seat.id}</small></label>)}</div> : <p className="field-hint">No returned seat IDs are available for this venue. Create numbered seats above first. The API has no route to list existing seats.{demo && " Demo venues have sample seats."}</p>}</fieldset>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button className="button secondary" type="button" onClick={onCancel}>Cancel</button><button className="button primary" type="submit" disabled={busy}>{busy ? "Adding…" : "Add tier"}</button></div>
        </form>
      </section>
    </div>
  );
}
