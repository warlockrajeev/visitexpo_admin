'use client';

/**
 * @file events/[id]/page.js
 * @description Dedicated Super Admin Event Details, Review & Edit Page.
 */

import React from 'react';
import { useParams } from 'next/navigation';
import AdminEventDetailView from '@/components/AdminEventDetailView.js';

export default function AdminEventDetailPage() {
  const params = useParams();
  const id = Array.isArray(params?.id) ? params.id[0] : params?.id;

  return <AdminEventDetailView eventId={id} source="events" />;
}
