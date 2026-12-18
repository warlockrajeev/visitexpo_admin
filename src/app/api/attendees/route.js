import { NextResponse } from 'next/server';

/**
 * @file api/attendees/route.js
 * @description Next.js route handler for client-admin to serve complete Event Attendees,
 * Interested People, and Event Followers from MongoDB (EventEngagement) with full
 * searchable exhibition list, multi-dimensional filters, sorting, and per-event ranking.
 */

const SERVER_API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
const WORDPRESS_URL = process.env.WORDPRESS_URL || 'https://visitexpo.in';
const WORDPRESS_API_KEY = process.env.WORDPRESS_API_KEY || 've_wp_sync_secret_2026_secure';

// Cache for directory exhibitions list
let cachedEvents = null;
let cachedEventsTimestamp = 0;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchAllEvents() {
  if (cachedEvents && Date.now() - cachedEventsTimestamp < CACHE_TTL) {
    return cachedEvents;
  }

  let events = [];

  // 0. High-speed database-backed all-directory endpoint from Express (MongoDB Atlas)
  try {
    const allRes = await fetch(`${SERVER_API_URL}/events/all-directory`, { cache: 'no-store' });
    if (allRes.ok) {
      const allJson = await allRes.json();
      if (Array.isArray(allJson.events) && allJson.events.length > 0) {
        events = allJson.events;
      }
    }
  } catch {}

  // 1. Try local Express directory endpoint
  if (events.length === 0) {
    try {
      const res = await fetch(`${SERVER_API_URL}/events/directory`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.data && Array.isArray(data.data.organizers)) {
          for (const org of data.data.organizers) {
            if (Array.isArray(org.events)) {
              events.push(...org.events);
            }
          }
        }
      }
    } catch {}
  }

  // 2. Fallback to client-dashboard wordpress-events if directory is empty
  if (events.length === 0) {
    try {
      const clientBase =
        process.env.NEXT_PUBLIC_CLIENT_URL ||
        (process.env.NODE_ENV === 'production' ? 'https://client.visitexpo.in' : 'http://localhost:3000');
      const res = await fetch(`${clientBase}/api/wordpress-events`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.events)) {
          events = data.events;
        }
      }
    } catch {}
  }

  // 3. Fallback to WordPress inspect-event-meta
  if (events.length === 0) {
    try {
      const res = await fetch(`${WORDPRESS_URL}/wp-json/visitexpo/v1/inspect-event-meta`, {
        headers: { 'X-VisitExpo-Key': WORDPRESS_API_KEY },
        cache: 'no-store'
      });
      if (res.ok) {
        const data = await res.json();
        const docs = data.data?.docs || [];
        events = docs.map((d) => ({
          id: String(d.id),
          title: d.title,
          slug: d.slug,
          city: d.meta?.ovaem_city?.[0] || 'India',
          venue: d.meta?.ovaem_address_event?.[0] || 'Exhibition Centre',
          dates: '2026 Edition',
          category: 'Trade Show',
          organizer: d.meta?.ovaem_org_name?.[0] || 'Verified Organizer'
        }));
      }
    } catch {}
  }

  if (events.length > 0) {
    const mapped = events.map((e) => {
      const slug = String(e.slug || e.id || 'expo').toLowerCase().trim();
      return {
        id: String(e.id || e._id || e.wpPostId || slug),
        title: String(e.title || slug.replace(/-/g, ' ').toUpperCase()).trim(),
        slug: String(e.slug || slug).trim(),
        city: String(e.city || 'India').trim(),
        dates: String(e.dates || 'Upcoming 2026').trim(),
        venue: String(e.venue || e.address || `${e.city || 'India'} Exhibition Center`).trim(),
        category: String(e.category || (Array.isArray(e.categories) && e.categories[0]) || 'Trade Show').trim(),
        organizer: String(e.organizer || e.orgName || 'Verified Organizer').trim(),
        image: e.image || e.banner || null,
        interestedCount: 0,
        followersCount: 0
      };
    });

    cachedEvents = mapped;
    cachedEventsTimestamp = Date.now();
    return mapped;
  }

  return [];
}

function formatDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const slugFilter = (searchParams.get('slug') || searchParams.get('eventId') || '').toLowerCase().trim();
    const tab = (searchParams.get('tab') || 'all').toLowerCase().trim(); // all | interested | followers | both | buyers | exhibitors
    const dummyFilter = (searchParams.get('dummyFilter') || 'all').toLowerCase().trim(); // all | real | dummy
    const categoryFilter = (searchParams.get('category') || 'all').trim();
    const cityFilter = (searchParams.get('city') || 'all').trim();
    const typeFilter = (searchParams.get('type') || 'all').trim();
    const dateRange = (searchParams.get('dateRange') || 'all').toLowerCase().trim(); // all | today | 7d | 30d | this_year
    const sortBy = (searchParams.get('sort') || 'newest').toLowerCase().trim();
    const search = (searchParams.get('search') || '').toLowerCase().trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));

    const [allEvents, engResult] = await Promise.all([
      fetchAllEvents(),
      (async () => {
        try {
          const engUrl = `${SERVER_API_URL}/engagements/all?limit=5000`;
          const engRes = await fetch(engUrl, {
            cache: 'no-store',
            headers: { 'x-admin-proxy': 'visitexpo-admin' }
          });
          if (engRes.ok) {
            const engJson = await engRes.json();
            if (engJson?.success && Array.isArray(engJson.data?.engagements)) {
              return {
                engagements: engJson.data.engagements,
                kpis: engJson.data.kpis || null
              };
            }
          }
        } catch (e) {
          console.warn('Could not fetch real engagements for admin:', e.message);
        }
        return { engagements: [], kpis: null };
      })()
    ]);

    const rawEngagements = engResult.engagements || [];
    const backendKpis = engResult.kpis || null;

    // Index allEvents by lowercase slug for fast metadata enrichment
    const eventMetaBySlug = new Map();
    allEvents.forEach((ev) => {
      if (ev.slug) eventMetaBySlug.set(ev.slug.toLowerCase(), ev);
    });

    // Compute per-event engagement stats across ALL active engagements first
    const countsBySlug = {};
    const distinctEventSlugs = new Set();
    let totalRealInterested = 0;
    let totalRealFollowers = 0;
    let totalRealBuyers = 0;
    let totalDummyCount = 0;

    // Transform raw engagements with EVERY interest & follow detail
    const allAttendees = rawEngagements.map((e) => {
      const isDummy =
        Boolean(e.isDummy) ||
        String(e.userEmail || '').toLowerCase().endsWith('@dummy.visitexpo.internal');
      const isInterested = Boolean(e.isInterested || e.type === 'interested' || e.type === 'both');
      const isFollower = Boolean(e.isFollowed || e.type === 'follower' || e.type === 'both');
      const isBoth = isInterested && isFollower;
      const isBookmarked = Boolean(e.isBookmarked || e.type === 'bookmark');
      const eventSlugLower = String(e.eventSlug || '').toLowerCase().trim();
      const matchedEventMeta = eventMetaBySlug.get(eventSlugLower);

      const resolvedCategory =
        (e.eventCategory && e.eventCategory !== 'Trade Show' ? e.eventCategory : '') ||
        matchedEventMeta?.category ||
        e.eventCategory ||
        'Trade Show';
      const resolvedCity = e.userCity || e.eventCity || matchedEventMeta?.city || 'India';
      const resolvedEventCity = e.eventCity || matchedEventMeta?.city || 'India';
      const resolvedVenue = e.eventVenue || matchedEventMeta?.venue || 'Exhibition Grounds';
      const resolvedDates = e.eventDates || matchedEventMeta?.dates || '2026 Edition';
      const resolvedOrganizer = e.organizerName || matchedEventMeta?.organizer || 'Verified Organizer';
      const resolvedEventTitle = e.eventTitle || matchedEventMeta?.title || eventSlugLower.replace(/-/g, ' ').toUpperCase();

      const attendeeType =
        e.userRole === 'exhibitor'
          ? 'Exhibitor & Brand'
          : e.userRole === 'organizer' || e.userRole === 'vip'
          ? 'VIP Delegate'
          : isFollower && !isInterested
          ? 'Event Follower'
          : 'Trade Buyer';

      const statusLabel = isBoth
        ? 'Interested & Follower'
        : isFollower
        ? 'Following Expo'
        : isInterested
        ? 'Confirmed Interested'
        : 'Bookmarked';

      if (eventSlugLower) {
        distinctEventSlugs.add(eventSlugLower);
        if (!countsBySlug[eventSlugLower]) {
          countsBySlug[eventSlugLower] = {
            slug: eventSlugLower,
            id: matchedEventMeta?.id || e.eventId || eventSlugLower,
            title: resolvedEventTitle,
            city: resolvedEventCity,
            venue: resolvedVenue,
            dates: resolvedDates,
            category: resolvedCategory,
            organizer: resolvedOrganizer,
            interested: 0,
            followers: 0,
            both: 0,
            total: 0,
            realCount: 0,
            dummyCount: 0,
            lastActivityAt: e.createdAt || null
          };
        }
        const bucket = countsBySlug[eventSlugLower];
        bucket.total += 1;
        if (isInterested) bucket.interested += 1;
        if (isFollower) bucket.followers += 1;
        if (isBoth) bucket.both += 1;
        if (isDummy) bucket.dummyCount += 1;
        else bucket.realCount += 1;
        if (e.createdAt && (!bucket.lastActivityAt || new Date(e.createdAt) > new Date(bucket.lastActivityAt))) {
          bucket.lastActivityAt = e.createdAt;
        }
      }

      if (isInterested) totalRealInterested += 1;
      if (isFollower) totalRealFollowers += 1;
      if (attendeeType === 'Trade Buyer' || isInterested) totalRealBuyers += 1;
      if (isDummy) totalDummyCount += 1;

      return {
        id: String(e._id),
        userId: String(e.userId || e.user || ''),
        name: e.userName || 'Attendee',
        designation: isDummy
          ? 'Dummy Engagement'
          : e.userDesignation || (e.userRole === 'visitor' ? 'Trade Delegate' : 'Industry Representative'),
        company: isDummy ? 'Admin Rapid Created' : e.userCompany || 'Registered Professional',
        city: resolvedCity,
        country: e.userCountry || e.eventCountry || 'India',
        avatar:
          e.userAvatar ||
          `https://ui-avatars.com/api/?name=${encodeURIComponent(e.userName || 'A')}&background=${isDummy ? 'd97706' : 'FF2E63'}&color=fff`,
        email: isDummy ? '' : e.userEmail || '',
        phone: isDummy ? '' : e.userPhone || '',
        userRole: e.userRole || 'visitor',
        passType: e.passType || 'Standard Trade Visitor',
        type: attendeeType,
        engagementType: e.type || (isBoth ? 'both' : isFollower ? 'follower' : 'interested'),
        status: statusLabel,
        recordStatus: e.status || 'active',
        isInterested,
        isFollower,
        isBoth,
        isBookmarked,
        verified: !isDummy,
        isLiveUser: !isDummy,
        isDummy,
        objective: e.objective || `Participating in ${resolvedEventTitle} for networking and procurement opportunities.`,
        createdAt: e.createdAt || null,
        updatedAt: e.updatedAt || e.createdAt || null,
        createdAtFormatted: formatDateTime(e.createdAt),
        updatedAtFormatted: formatDateTime(e.updatedAt || e.createdAt),
        registeredTime: `${new Date(e.createdAt || Date.now()).toLocaleDateString()} (${isDummy ? 'Dummy' : 'Live User'})`,
        event: {
          id: matchedEventMeta?.id || e.eventId || eventSlugLower,
          title: resolvedEventTitle,
          slug: eventSlugLower,
          city: resolvedEventCity,
          country: e.eventCountry || 'India',
          venue: resolvedVenue,
          dates: resolvedDates,
          category: resolvedCategory,
          organizer: resolvedOrganizer
        }
      };
    });

    // Attach per-event traction totals onto each attendee record for event-level sorting & display
    const enrichedAttendees = allAttendees.map((att) => {
      const bucket = countsBySlug[att.event?.slug] || { total: 0, interested: 0, followers: 0, both: 0 };
      return {
        ...att,
        event: {
          ...att.event,
          totalAttendees: bucket.total,
          interestedCount: bucket.interested,
          followersCount: bucket.followers,
          bothCount: bucket.both
        }
      };
    });

    // Extract filter facets across all records
    const categorySet = new Set();
    const citySet = new Set();
    enrichedAttendees.forEach((a) => {
      if (a.event?.category) categorySet.add(a.event.category);
      if (a.city) citySet.add(a.city);
      if (a.event?.city) citySet.add(a.event.city);
    });
    const facets = {
      categories: Array.from(categorySet).filter(Boolean).sort((a, b) => a.localeCompare(b)),
      cities: Array.from(citySet).filter(Boolean).sort((a, b) => a.localeCompare(b))
    };

    // Determine selected event details
    let selectedEvent = null;
    if (slugFilter && slugFilter !== 'all') {
      const matched = allEvents.find(
        (e) =>
          e.slug.toLowerCase() === slugFilter ||
          String(e.id).toLowerCase() === slugFilter
      );
      const realCount = countsBySlug[slugFilter] || {
        interested: 0,
        followers: 0,
        both: 0,
        total: 0,
        realCount: 0,
        dummyCount: 0
      };
      selectedEvent = matched
        ? {
            ...matched,
            interestedCount: realCount.interested,
            followersCount: realCount.followers,
            bothCount: realCount.both || 0,
            totalCount: realCount.total || 0,
            realCount: realCount.realCount || 0,
            dummyCount: realCount.dummyCount || 0
          }
        : {
            id: slugFilter,
            slug: slugFilter,
            title: realCount.title || slugFilter.replace(/-/g, ' ').toUpperCase(),
            city: realCount.city || 'India',
            venue: realCount.venue || 'Exhibition Hall',
            dates: realCount.dates || '2026',
            category: realCount.category || 'Trade Show',
            organizer: realCount.organizer || 'Verified Organizer',
            interestedCount: realCount.interested,
            followersCount: realCount.followers,
            bothCount: realCount.both || 0,
            totalCount: realCount.total || 0,
            realCount: realCount.realCount || 0,
            dummyCount: realCount.dummyCount || 0
          };
    }

    // Apply all filters cleanly
    let filteredAttendees = enrichedAttendees;

    if (slugFilter && slugFilter !== 'all') {
      filteredAttendees = filteredAttendees.filter(
        (a) =>
          a.event?.slug?.toLowerCase() === slugFilter ||
          String(a.event?.id || '').toLowerCase() === slugFilter
      );
    }

    if (tab === 'interested') {
      filteredAttendees = filteredAttendees.filter((a) => a.isInterested);
    } else if (tab === 'followers') {
      filteredAttendees = filteredAttendees.filter((a) => a.isFollower);
    } else if (tab === 'both') {
      filteredAttendees = filteredAttendees.filter((a) => a.isBoth);
    } else if (tab === 'buyers') {
      filteredAttendees = filteredAttendees.filter((a) => a.type === 'Trade Buyer');
    } else if (tab === 'exhibitors') {
      filteredAttendees = filteredAttendees.filter((a) => a.type === 'Exhibitor & Brand');
    }

    if (dummyFilter === 'dummy') {
      filteredAttendees = filteredAttendees.filter((a) => a.isDummy);
    } else if (dummyFilter === 'real') {
      filteredAttendees = filteredAttendees.filter((a) => !a.isDummy);
    }

    if (typeFilter && typeFilter !== 'all') {
      filteredAttendees = filteredAttendees.filter((a) => a.type === typeFilter);
    }

    if (categoryFilter && categoryFilter !== 'all') {
      const catLower = categoryFilter.toLowerCase();
      filteredAttendees = filteredAttendees.filter((a) =>
        String(a.event?.category || '').toLowerCase().includes(catLower)
      );
    }

    if (cityFilter && cityFilter !== 'all') {
      const cityLower = cityFilter.toLowerCase();
      filteredAttendees = filteredAttendees.filter(
        (a) =>
          String(a.city || '').toLowerCase().includes(cityLower) ||
          String(a.event?.city || '').toLowerCase().includes(cityLower)
      );
    }

    if (dateRange && dateRange !== 'all') {
      const now = new Date();
      let cutoff = null;
      if (dateRange === 'today') {
        cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (dateRange === '7d') {
        cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      } else if (dateRange === '30d') {
        cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      } else if (dateRange === 'this_year') {
        cutoff = new Date(now.getFullYear(), 0, 1);
      }
      if (cutoff) {
        filteredAttendees = filteredAttendees.filter((a) => a.createdAt && new Date(a.createdAt) >= cutoff);
      }
    }

    if (search) {
      filteredAttendees = filteredAttendees.filter((a) => {
        return (
          a.name?.toLowerCase().includes(search) ||
          a.company?.toLowerCase().includes(search) ||
          a.email?.toLowerCase().includes(search) ||
          a.phone?.toLowerCase().includes(search) ||
          a.designation?.toLowerCase().includes(search) ||
          a.city?.toLowerCase().includes(search) ||
          a.country?.toLowerCase().includes(search) ||
          a.type?.toLowerCase().includes(search) ||
          a.event?.title?.toLowerCase().includes(search) ||
          a.event?.slug?.toLowerCase().includes(search) ||
          a.event?.category?.toLowerCase().includes(search) ||
          a.event?.organizer?.toLowerCase().includes(search)
        );
      });
    }

    // Apply sorting (including sorting by events with most attendees / interested / followers)
    filteredAttendees = [...filteredAttendees].sort((a, b) => {
      if (sortBy === 'oldest') {
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      }
      if (sortBy === 'event_most_attendees') {
        return (
          (b.event?.totalAttendees || 0) - (a.event?.totalAttendees || 0) ||
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
      }
      if (sortBy === 'event_most_interested') {
        return (
          (b.event?.interestedCount || 0) - (a.event?.interestedCount || 0) ||
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
      }
      if (sortBy === 'event_most_followers') {
        return (
          (b.event?.followersCount || 0) - (a.event?.followersCount || 0) ||
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
      }
      if (sortBy === 'name_asc') {
        return String(a.name || '').localeCompare(String(b.name || ''));
      }
      if (sortBy === 'name_desc') {
        return String(b.name || '').localeCompare(String(a.name || ''));
      }
      if (sortBy === 'event_asc') {
        return String(a.event?.title || '').localeCompare(String(b.event?.title || ''));
      }
      // default: newest
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    // Compute final KPIs
    const kpis = selectedEvent
      ? {
          totalInterested: filteredAttendees.filter((a) => a.isInterested).length,
          totalFollowers: filteredAttendees.filter((a) => a.isFollower).length,
          totalBoth: filteredAttendees.filter((a) => a.isBoth).length,
          totalBuyers: filteredAttendees.filter((a) => a.type === 'Trade Buyer' || a.isInterested).length,
          totalDummy: filteredAttendees.filter((a) => a.isDummy).length,
          totalReal: filteredAttendees.filter((a) => !a.isDummy).length,
          totalEvents: 1
        }
      : {
          totalInterested: totalRealInterested || backendKpis?.totalInterested || 0,
          totalFollowers: totalRealFollowers || backendKpis?.totalFollowers || 0,
          totalBoth: allAttendees.filter((a) => a.isBoth).length,
          totalBuyers: totalRealBuyers || backendKpis?.totalBuyers || 0,
          totalDummy: totalDummyCount,
          totalReal: Math.max(0, allAttendees.length - totalDummyCount),
          totalEvents: distinctEventSlugs.size || backendKpis?.totalEvents || 0
        };

    // Build Event Leaderboard (all events with >= 1 attendee/follower, ranked by most attendees first)
    const eventLeaderboard = Object.values(countsBySlug)
      .sort((a, b) => b.total - a.total || b.interested - a.interested || b.followers - a.followers);

    // Build COMPLETE searchable exhibition list (engaged events ranked first, followed by ALL remaining events)
    const engagedEventsList = eventLeaderboard.map((info) => ({
      id: info.id,
      slug: info.slug,
      title: info.title,
      city: info.city,
      dates: info.dates,
      category: info.category,
      venue: info.venue,
      organizer: info.organizer,
      interestedCount: info.interested,
      followersCount: info.followers,
      bothCount: info.both,
      totalCount: info.total,
      realCount: info.realCount,
      dummyCount: info.dummyCount,
      hasEngagements: true
    }));

    const otherEvents = allEvents
      .filter((e) => !distinctEventSlugs.has(e.slug.toLowerCase()))
      .map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        city: e.city,
        dates: e.dates,
        category: e.category,
        venue: e.venue,
        organizer: e.organizer,
        interestedCount: 0,
        followersCount: 0,
        bothCount: 0,
        totalCount: 0,
        realCount: 0,
        dummyCount: 0,
        hasEngagements: false
      }));

    const eventsList = [...engagedEventsList, ...otherEvents];

    // Pagination
    const totalRecords = filteredAttendees.length;
    const startIndex = (page - 1) * limit;
    const paginatedAttendees = filteredAttendees.slice(startIndex, startIndex + limit);

    return NextResponse.json({
      success: true,
      kpis,
      facets,
      selectedEvent,
      eventsList,
      totalDirectoryEvents: eventsList.length,
      eventLeaderboard,
      attendees: paginatedAttendees,
      total: totalRecords,
      page,
      limit,
      totalPages: Math.ceil(totalRecords / limit) || 1
    });
  } catch (error) {
    console.error('[client-admin/api/attendees] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const deleteUser = searchParams.get('deleteUser') === 'true';

    let body = {};
    try {
      body = await request.json();
    } catch {}

    const targetId = id || body.id;
    const shouldDeleteUser = deleteUser || body.deleteUser === true;

    if (!targetId) {
      return NextResponse.json(
        { success: false, error: 'Attendee / Engagement ID is required' },
        { status: 400 }
      );
    }

    const authHeader = request.headers.get('authorization') || '';

    // Forward to Express server endpoint
    const serverUrl = `${SERVER_API_URL}/engagements/${encodeURIComponent(targetId)}?deleteUser=${shouldDeleteUser ? 'true' : 'false'}`;
    const res = await fetch(serverUrl, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(authHeader ? { Authorization: authHeader } : {})
      },
      body: JSON.stringify({ deleteUser: shouldDeleteUser })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return NextResponse.json({
        success: true,
        message: data.message || 'Attendee record deleted successfully.',
        ...data
      });
    }

    return NextResponse.json(
      { success: false, error: data.message || data.error || 'Failed to delete attendee record.' },
      { status: res.status }
    );
  } catch (error) {
    console.error('[client-admin/api/attendees DELETE] Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
