import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  db,
  auth,
  isFirebaseConfigured,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AttendanceRecord,
  LeaveRequest,
  HelpdeskTicket,
  HelpdeskMessage,
  NotificationItem,
  WorkMode,
  User,
  OfficeLocation,
  Shift,
  RemoteWorkRequest,
  RemoteWorkStatus,
  CompanyProfile,
} from '../types/attendance';
import { INITIAL_LEAVES } from '../data/mockData';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const cleaned: Record<string, any> = {};
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined) {
      cleaned[k] = v;
    }
  });
  return cleaned;
}

function safeHandleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  try {
    handleFirestoreError(error, operationType, path);
  } catch (formattedError) {
    console.warn('[Firestore] Operation warning:', formattedError);
  }
}

function isPrivilegedFirebaseAccount(): boolean {
  return Boolean(
    auth.currentUser?.email &&
      auth.currentUser.email.toLowerCase() === 'projectrifaazharr@gmail.com'
  );
}

export const firebaseService = {
  // ====================================================================
  // 1. PRESENSI & KOORDINAT GPS (Cloud Firestore: 'attendance_records' & 'attendances')
  // ====================================================================

  async recordClockIn(params: {
    userId: string;
    userName: string;
    userNik: string;
    userDepartment: string;
    userAvatar: string;
    latitude: number;
    longitude: number;
    distanceMeters: number;
    isInRadius: boolean;
    selfieUrl?: string;
    workMode: WorkMode;
    status: AttendanceRecord['status'];
    lateMinutes: number;
    notes?: string;
    verifiedBy?: string;
    isVerified?: boolean;
  }) {
    if (!isFirebaseConfigured || !auth.currentUser) return { success: true };

    const now = new Date();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const docId = `att_${params.userId}_${todayDate}`;

    const firestoreWorkMode =
      params.workMode === 'WFA'
        ? 'WFH'
        : params.workMode === 'Dinas Luar'
        ? 'Dinas'
        : params.workMode;

    const recordData = stripUndefined({
      id: docId,
      userId: params.userId,
      authUid: auth.currentUser.uid,
      userName: params.userName,
      userNik: params.userNik,
      userDepartment: params.userDepartment,
      userAvatar: params.userAvatar || '',
      date: todayDate,
      clockIn: new Date().toLocaleTimeString('id-ID', { hour12: false }),
      clockInSelfie: params.selfieUrl,
      clockInLat: params.latitude,
      clockInLng: params.longitude,
      clockInDistanceMtr: params.distanceMeters,
      clockInIsInRadius: params.isInRadius,
      workMode: firestoreWorkMode,
      status: params.status,
      lateMinutes: params.lateMinutes,
      overtimeMinutes: 0,
      notes: (params.notes || `Clock in ${params.workMode} via HadirKu Firebase`).slice(0, 500),
      isVerified: params.isVerified ?? params.isInRadius,
      verifiedBy:
        params.verifiedBy ?? (params.isInRadius ? 'Otomatis (Geofence)' : 'Menunggu Approval HRD'),
      createdAt: new Date().toISOString(),
      serverUpdated: serverTimestamp(),
    });

    try {
      await Promise.all([
        setDoc(doc(db, 'attendance_records', docId), recordData, { merge: true }),
        setDoc(doc(db, 'attendances', docId), recordData, { merge: true }),
      ]);
      return { success: true, docId };
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, `attendance_records/${docId}`);
      return { success: false, error: err };
    }
  },

  async recordClockOut(params: {
    userId: string;
    latitude: number;
    longitude: number;
    selfieUrl?: string;
    overtimeMinutes: number;
    employeeConfirmedOut?: boolean;
    isOvertimeActive?: boolean;
    overtimeEnd?: string;
    status?: AttendanceRecord['status'];
    notes?: string;
  }) {
    if (!isFirebaseConfigured || !auth.currentUser) return { success: true };

    const now = new Date();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const docId = `att_${params.userId}_${todayDate}`;
    const path = `attendances/${docId}`;

    const updatePayload = stripUndefined({
      clockOut: new Date().toLocaleTimeString('id-ID', { hour12: false }),
      clockOutLat: params.latitude,
      clockOutLng: params.longitude,
      clockOutSelfie: params.selfieUrl,
      overtimeMinutes: params.overtimeMinutes,
      employeeConfirmedOut: params.employeeConfirmedOut ?? true,
      isOvertimeActive: params.isOvertimeActive,
      overtimeEnd: params.overtimeEnd,
      status: params.status ?? (params.overtimeMinutes > 60 ? 'lembur' : undefined),
      notes: params.notes ? params.notes.slice(0, 500) : undefined,
      serverUpdated: serverTimestamp(),
    });

    try {
      await Promise.all([
        updateDoc(doc(db, 'attendances', docId), updatePayload).catch(() => {}),
        updateDoc(doc(db, 'attendance_records', docId), updatePayload).catch(() => {}),
      ]);
      return { success: true };
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
      return { success: false, error: err };
    }
  },

  async updateOvertimeRecord(params: {
    userId: string;
    overtimeStart?: string;
    overtimeEnd?: string;
    isOvertimeActive: boolean;
    overtimeMinutes: number;
    status?: AttendanceRecord['status'];
  }) {
    if (!isFirebaseConfigured || !auth.currentUser) return { success: true };

    const now = new Date();
    const todayDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const docId = `att_${params.userId}_${todayDate}`;
    const path = `attendances/${docId}`;

    const updatePayload = stripUndefined({
      overtimeStart: params.overtimeStart,
      overtimeEnd: params.overtimeEnd,
      isOvertimeActive: params.isOvertimeActive,
      overtimeMinutes: params.overtimeMinutes,
      status: params.status,
      serverUpdated: serverTimestamp(),
    });

    try {
      await Promise.all([
        updateDoc(doc(db, 'attendances', docId), updatePayload).catch(() => {}),
        updateDoc(doc(db, 'attendance_records', docId), updatePayload).catch(() => {}),
      ]);
      return { success: true };
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
      return { success: false, error: err };
    }
  },

  async updateAttendanceVerification(
    recordId: string,
    isVerified: boolean,
    verifiedBy: string,
    notes?: string
  ) {
    if (!isFirebaseConfigured || !auth.currentUser) return { success: true };
    const payload = stripUndefined({
      isVerified,
      verifiedBy,
      verificationNotes: notes ? notes.slice(0, 500) : undefined,
      serverUpdated: serverTimestamp(),
    });
    try {
      await Promise.all([
        updateDoc(doc(db, 'attendances', recordId), payload).catch(() => {}),
        updateDoc(doc(db, 'attendance_records', recordId), payload).catch(() => {}),
      ]);
      return { success: true };
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, `attendance_records/${recordId}`);
      return { success: false, error: err };
    }
  },

  async deleteAttendance(recordId: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'attendances', recordId)),
        deleteDoc(doc(db, 'attendance_records', recordId)),
      ]);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, `attendance_records/${recordId}`);
    }
  },

  // ====================================================================
  // 2. PENYIMPANAN BERKAS (Base64 / Data URLs)
  // ====================================================================

  async uploadSelfie(
    imageBlobOrDataUrl: Blob | string,
    _fileName: string,
    _userId: string
  ): Promise<string> {
    if (typeof imageBlobOrDataUrl === 'string') {
      return imageBlobOrDataUrl;
    }
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve('');
      reader.readAsDataURL(imageBlobOrDataUrl);
    });
  },

  async uploadPDFDocument(
    file: File | Blob,
    fileName: string,
    userId: string
  ): Promise<{ url: string; path: string }> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve({
          url: reader.result as string,
          path: `firestore/${userId}/${fileName}`,
        });
      };
      reader.onerror = () => {
        resolve({
          url: URL.createObjectURL(file),
          path: `local/${fileName}`,
        });
      };
      reader.readAsDataURL(file);
    });
  },

  // ====================================================================
  // 3. SINKRONISASI REAL-TIME (Cloud Firestore onSnapshot)
  // ====================================================================

  subscribeToAttendances(
    userRole: string,
    onData: (records: AttendanceRecord[]) => void
  ) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }

    const colPath = 'attendance_records';
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();
    const targetQuery = isPrivileged
      ? collection(db, colPath)
      : query(collection(db, colPath), where('authUid', '==', auth.currentUser.uid));

    let fallbackUnsub: (() => void) | null = null;

    const unsub = onSnapshot(
      targetQuery,
      (snapshot) => {
        const list: AttendanceRecord[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as AttendanceRecord);
        });
        onData(list);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
        try {
          const fallbackQuery = isPrivileged
            ? collection(db, 'attendances')
            : query(collection(db, 'attendances'), where('authUid', '==', auth.currentUser?.uid || ''));
          fallbackUnsub = onSnapshot(
            fallbackQuery,
            (s2) => {
              const list2: AttendanceRecord[] = [];
              s2.forEach((d) => list2.push(d.data() as AttendanceRecord));
              onData(list2);
            },
            (err2) => {
              safeHandleFirestoreError(err2, OperationType.LIST, 'attendances');
            }
          );
        } catch (e) {
          console.warn('Fallback attendances listener error:', e);
        }
      }
    );

    return {
      unsubscribe: () => {
        unsub();
        if (fallbackUnsub) fallbackUnsub();
      },
    };
  },

  subscribeToNotifications(onData: (notifs: NotificationItem[]) => void, userRole?: string) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }

    const colPath = 'notifications';
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();
    const q = isPrivileged
      ? collection(db, colPath)
      : query(collection(db, colPath), where('authUid', '==', auth.currentUser.uid));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const list: NotificationItem[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as NotificationItem);
        });
        onData(list);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return { unsubscribe: unsub };
  },

  async saveNotification(notif: NotificationItem) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `notifications/${notif.id}`;
    const payload = stripUndefined({
      ...notif,
      userId: notif.userId || auth.currentUser.uid,
      authUid: auth.currentUser.uid,
      title: notif.title.slice(0, 150),
      message: notif.message.slice(0, 500),
      serverCreated: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'notifications', notif.id), payload);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async markNotificationRead(id: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `notifications/${id}`;
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async markAllNotificationsRead(ids: string[]) {
    if (!isFirebaseConfigured || !auth.currentUser || ids.length === 0) return;
    try {
      await Promise.all(
        ids.map((id) => updateDoc(doc(db, 'notifications', id), { isRead: true }).catch(() => {}))
      );
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  },

  subscribeToHelpdeskMessages(ticketId: string, onMessages: (msgs: HelpdeskMessage[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }

    const subPath = `helpdesk_tickets/${ticketId}/messages`;
    const q = query(collection(db, 'helpdesk_tickets', ticketId, 'messages'), orderBy('timestamp', 'asc'));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const msgs: HelpdeskMessage[] = [];
        snapshot.forEach((d) => {
          msgs.push(d.data() as HelpdeskMessage);
        });
        onMessages(msgs);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, subPath);
      }
    );

    return { unsubscribe: unsub };
  },

  // ====================================================================
  // 4. PENGAJUAN CUTI & SURAT SAKIT (Cloud Firestore: 'leave_requests')
  // ====================================================================

  async saveLeaveRequest(request: LeaveRequest) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `leave_requests/${request.id}`;
    try {
      const payload = stripUndefined({
        ...request,
        authUid: auth.currentUser.uid,
        reason: request.reason.slice(0, 500),
        serverCreated: serverTimestamp(),
      });
      await setDoc(doc(db, 'leave_requests', request.id), payload);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateLeaveStatus(
    requestId: string,
    status: 'approved' | 'rejected',
    reviewer: { id: string; name: string; notes?: string },
    fullRequest?: LeaveRequest
  ) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `leave_requests/${requestId}`;
    try {
      const fallback = fullRequest || INITIAL_LEAVES.find((l) => l.id === requestId);

      const updateData: Record<string, any> = stripUndefined({
        status,
        reviewerId: reviewer.id,
        reviewerName: reviewer.name,
        reviewerNotes: (reviewer.notes || (status === 'approved' ? 'Disetujui HRD' : 'Ditolak HRD')).slice(0, 500),
        hrSignature: reviewer.name ? `${reviewer.name} (HR Operations Lead)` : undefined,
        reviewedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        serverUpdated: serverTimestamp(),
      });

      if (fallback) {
        Object.assign(
          updateData,
          stripUndefined({
            id: fallback.id,
            letterNumber: fallback.letterNumber || '',
            categoryKind: fallback.categoryKind || 'cuti',
            userId: fallback.userId,
            userName: fallback.userName,
            userNik: fallback.userNik || '',
            userDepartment: fallback.userDepartment || '',
            userPosition: fallback.userPosition || '',
            userPhone: fallback.userPhone || '',
            userAvatar: fallback.userAvatar || '',
            type: fallback.type,
            startDate: fallback.startDate,
            endDate: fallback.endDate,
            totalDays: fallback.totalDays,
            reason: (fallback.reason || '').slice(0, 500),
            emergencyContact: fallback.emergencyContact || '',
            employeeSignature: fallback.employeeSignature || '',
            signedAt: fallback.signedAt || '',
            documentUrl: fallback.documentUrl || '',
            documentName: fallback.documentName || '',
            documentSize: fallback.documentSize || '',
            doctorClinicName: fallback.doctorClinicName || '',
            doctorLetterNo: fallback.doctorLetterNo || '',
            createdAt: fallback.createdAt || new Date().toISOString(),
            status,
          })
        );
      }

      await setDoc(doc(db, 'leave_requests', requestId), updateData, { merge: true });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  subscribeToLeaveRequests(userRole: string, onData: (leaves: LeaveRequest[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'leave_requests';
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();
    const targetQuery = isPrivileged
      ? collection(db, colPath)
      : query(collection(db, colPath), where('authUid', '==', auth.currentUser.uid));

    const unsub = onSnapshot(
      targetQuery,
      (snapshot) => {
        const list: LeaveRequest[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as LeaveRequest);
        });
        onData(list);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    return { unsubscribe: unsub };
  },

  async deleteLeaveRequest(id: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `leave_requests/${id}`;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'leave_requests', id)),
        deleteDoc(doc(db, 'leaves', id)).catch(() => {}),
      ]);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ====================================================================
  // 5. PERMOHONAN IZIN WFH / WFA (Cloud Firestore: 'remote_work_requests')
  // ====================================================================

  async saveRemoteWorkRequest(request: RemoteWorkRequest) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `remote_work_requests/${request.id}`;
    const safeAvatar =
      request.userAvatar && request.userAvatar.length <= 900 ? request.userAvatar : '';
    try {
      const payload = stripUndefined({
        ...request,
        authUid: auth.currentUser.uid,
        userName: request.userName.slice(0, 100),
        userNik: (request.userNik || '').slice(0, 30),
        userDepartment: (request.userDepartment || '').slice(0, 80),
        userAvatar: safeAvatar,
        workLocation: request.workLocation ? request.workLocation.slice(0, 200) : undefined,
        reason: request.reason.slice(0, 500),
        proofPhoto: (request.proofPhoto || '').slice(0, 500000),
        serverCreated: serverTimestamp(),
      });
      await setDoc(doc(db, 'remote_work_requests', request.id), payload, { merge: true });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateRemoteWorkStatus(
    requestId: string,
    status: Exclude<RemoteWorkStatus, 'pending'>,
    reviewerName: string,
    reviewerNotes: string,
    fullRequest?: RemoteWorkRequest
  ) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `remote_work_requests/${requestId}`;
    const reviewedAt = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const safeAvatar =
      fullRequest?.userAvatar && fullRequest.userAvatar.length <= 900
        ? fullRequest.userAvatar
        : '';
    try {
      const payload = stripUndefined({
        ...(fullRequest || {}),
        userAvatar: fullRequest ? safeAvatar : undefined,
        status,
        reviewedBy: reviewerName.slice(0, 100),
        reviewerNotes: reviewerNotes.slice(0, 500),
        reviewedAt,
        serverUpdated: serverTimestamp(),
      });
      await setDoc(doc(db, 'remote_work_requests', requestId), payload, { merge: true });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  subscribeRemoteWorkRequests(userRole: string, onData: (requests: RemoteWorkRequest[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'remote_work_requests';
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();
    const targetQuery = isPrivileged
      ? collection(db, colPath)
      : query(collection(db, colPath), where('authUid', '==', auth.currentUser.uid));

    const unsub = onSnapshot(
      targetQuery,
      (snapshot) => {
        const list: RemoteWorkRequest[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as RemoteWorkRequest);
        });
        onData(list);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return { unsubscribe: unsub };
  },

  // ====================================================================
  // 6. HELPDESK & KONSULTASI (Cloud Firestore: 'helpdesk_tickets')
  // ====================================================================

  async saveHelpdeskTicket(ticket: HelpdeskTicket) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `helpdesk_tickets/${ticket.id}`;
    try {
      await setDoc(
        doc(db, 'helpdesk_tickets', ticket.id),
        stripUndefined({
          id: ticket.id,
          ticketNumber: ticket.ticketNumber,
          userId: ticket.userId,
          authUid: auth.currentUser.uid,
          userName: ticket.userName,
          userDepartment: ticket.userDepartment,
          userAvatar: ticket.userAvatar || '',
          category: ticket.category,
          subject: ticket.subject.slice(0, 200),
          priority: ticket.priority,
          status: ticket.status,
          createdAt: ticket.createdAt,
          updatedAt: ticket.updatedAt,
          messages: Array.isArray(ticket.messages) ? ticket.messages : [],
          serverCreated: serverTimestamp(),
        })
      );

      if (ticket.messages && ticket.messages.length > 0) {
        const firstMsg = ticket.messages[0];
        await setDoc(
          doc(db, 'helpdesk_tickets', ticket.id, 'messages', firstMsg.id),
          stripUndefined({
            ...firstMsg,
            authUid: auth.currentUser.uid,
            message: firstMsg.message.slice(0, 2000),
          })
        );
      }
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async sendHelpdeskMessage(ticketId: string, message: HelpdeskMessage) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `helpdesk_tickets/${ticketId}/messages/${message.id}`;
    try {
      await setDoc(
        doc(db, 'helpdesk_tickets', ticketId, 'messages', message.id),
        stripUndefined({
          ...message,
          authUid: auth.currentUser.uid,
          message: message.message.slice(0, 2000),
        })
      );
      await updateDoc(doc(db, 'helpdesk_tickets', ticketId), {
        updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        serverUpdated: serverTimestamp(),
      });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateTicketStatus(ticketId: string, status: HelpdeskTicket['status']) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `helpdesk_tickets/${ticketId}`;
    try {
      await updateDoc(doc(db, 'helpdesk_tickets', ticketId), {
        status,
        updatedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        serverUpdated: serverTimestamp(),
      });
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  subscribeHelpdeskTickets(userRole: string, onData: (tickets: HelpdeskTicket[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'helpdesk_tickets';
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();
    const targetQuery = isPrivileged
      ? collection(db, colPath)
      : query(collection(db, colPath), where('authUid', '==', auth.currentUser.uid));

    const unsub = onSnapshot(
      targetQuery,
      async (snapshot) => {
        const list: HelpdeskTicket[] = [];
        for (const d of snapshot.docs) {
          const data = d.data() as Omit<HelpdeskTicket, 'messages'> & { messages?: HelpdeskMessage[] };
          let msgs: HelpdeskMessage[] = Array.isArray(data.messages) ? data.messages : [];
          try {
            const msgSnap = await getDocs(
              query(collection(db, 'helpdesk_tickets', d.id, 'messages'), orderBy('timestamp', 'asc'))
            );
            if (!msgSnap.empty) {
              msgs = msgSnap.docs.map((m) => m.data() as HelpdeskMessage);
            }
          } catch {
            // Preserve existing/empty messages gracefully
          }
          list.push({
            ...data,
            messages: msgs,
          } as HelpdeskTicket);
        }
        onData(list);
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );

    return { unsubscribe: unsub };
  },

  // ====================================================================
  // 7. KANTOR & SHIFT KERJA (Cloud Firestore: 'offices' & 'shifts')
  // ====================================================================

  subscribeOffices(onData: (offices: OfficeLocation[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'offices';
    const unsub = onSnapshot(
      collection(db, colPath),
      (snapshot) => {
        const list: OfficeLocation[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as OfficeLocation);
        });
        if (list.length > 0) {
          onData(list);
        }
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    return { unsubscribe: unsub };
  },

  async saveOffice(office: OfficeLocation) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `offices/${office.id}`;
    try {
      await setDoc(doc(db, 'offices', office.id), stripUndefined(office));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateOffice(officeId: string, data: Partial<OfficeLocation>) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `offices/${officeId}`;
    try {
      await updateDoc(doc(db, 'offices', officeId), stripUndefined(data));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteOffice(officeId: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `offices/${officeId}`;
    try {
      await deleteDoc(doc(db, 'offices', officeId));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  subscribeShifts(onData: (shifts: Shift[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'shifts';
    const unsub = onSnapshot(
      collection(db, colPath),
      (snapshot) => {
        const list: Shift[] = [];
        snapshot.forEach((d) => {
          list.push(d.data() as Shift);
        });
        if (list.length > 0) {
          onData(list);
        }
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    return { unsubscribe: unsub };
  },

  async saveShift(shift: Shift) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `shifts/${shift.id}`;
    try {
      await setDoc(doc(db, 'shifts', shift.id), stripUndefined(shift));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async updateShift(shiftId: string, data: Partial<Shift>) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `shifts/${shiftId}`;
    try {
      await updateDoc(doc(db, 'shifts', shiftId), stripUndefined(data));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, path);
    }
  },

  async deleteShift(shiftId: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = `shifts/${shiftId}`;
    try {
      await deleteDoc(doc(db, 'shifts', shiftId));
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, path);
    }
  },

  // ====================================================================
  // 8. PENGATURAN APLIKASI (Cloud Firestore: 'app_settings')
  // ====================================================================

  subscribeAppSettings(callbacks: {
    onCompanyProfile?: (profile: CompanyProfile) => void;
    onBarcodeCycle?: (data: { token: string; updatedAt: string; resetTime?: string }) => void;
  }) {
    if (!isFirebaseConfigured || !auth.currentUser) {
      return { unsubscribe: () => {} };
    }
    const colPath = 'app_settings';
    const unsub = onSnapshot(
      collection(db, colPath),
      (snapshot) => {
        snapshot.forEach((d) => {
          const data = d.data();
          if (d.id === 'company_profile' && callbacks.onCompanyProfile) {
            callbacks.onCompanyProfile({
              companyName: data.companyName || '',
              appBrandName: data.appBrandName || '',
              website: data.website || '',
              email: data.email || '',
              phone: data.phone || '',
              address: data.address || '',
            });
          }
          if (d.id === 'barcode_cycle' && callbacks.onBarcodeCycle && (data.token || data.resetTime)) {
            callbacks.onBarcodeCycle({
              token: data.token || '',
              updatedAt: data.updatedAt || '',
              resetTime: data.resetTime || undefined,
            });
          }
        });
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, colPath);
      }
    );
    return { unsubscribe: unsub };
  },

  async saveCompanyProfile(profile: CompanyProfile) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = 'app_settings/company_profile';
    try {
      await setDoc(
        doc(db, 'app_settings', 'company_profile'),
        stripUndefined({
          id: 'company_profile',
          ...profile,
          updatedAt: new Date().toISOString(),
        }),
        { merge: true }
      );
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  async saveBarcodeCycle(data: { token: string; updatedAt: string; resetTime?: string }) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const path = 'app_settings/barcode_cycle';
    try {
      await setDoc(
        doc(db, 'app_settings', 'barcode_cycle'),
        stripUndefined({
          id: 'barcode_cycle',
          token: data.token,
          updatedAt: data.updatedAt,
          resetTime: data.resetTime,
        }),
        { merge: true }
      );
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, path);
    }
  },

  // ====================================================================
  // 9. MASTER DATA SEEDING & USER MANAGEMENT
  // ====================================================================

  async seedMasterDataIfEmpty(data: {
    offices: OfficeLocation[];
    shifts: Shift[];
    users: User[];
    leaveRequests?: LeaveRequest[];
    companyProfile?: CompanyProfile;
    barcodeCycle?: { token: string; updatedAt: string; resetTime?: string };
  }) {
    if (!isFirebaseConfigured || !auth.currentUser) return;

    try {
      const officeCol = await getDocs(collection(db, 'offices'));
      if (officeCol.empty) {
        for (const ofc of data.offices) {
          await setDoc(doc(db, 'offices', ofc.id), stripUndefined(ofc));
        }
      }

      const shiftCol = await getDocs(collection(db, 'shifts'));
      if (shiftCol.empty) {
        for (const shf of data.shifts) {
          await setDoc(doc(db, 'shifts', shf.id), stripUndefined(shf));
        }
      }

      const usersCol = await getDocs(collection(db, 'users'));
      if (usersCol.empty) {
        for (const usr of data.users) {
          await setDoc(doc(db, 'users', usr.id), stripUndefined(usr));
        }
      }

      const leaveCol = await getDocs(collection(db, 'leave_requests'));
      if (leaveCol.empty) {
        const initialLeaves = data.leaveRequests || INITIAL_LEAVES;
        for (const l of initialLeaves) {
          await setDoc(
            doc(db, 'leave_requests', l.id),
            stripUndefined({
              ...l,
              serverCreated: serverTimestamp(),
            })
          );
        }
      }

      const settingsCol = await getDocs(collection(db, 'app_settings'));
      if (settingsCol.empty) {
        if (data.companyProfile) {
          await setDoc(doc(db, 'app_settings', 'company_profile'), {
            id: 'company_profile',
            ...data.companyProfile,
            updatedAt: new Date().toISOString(),
          });
        }
        if (data.barcodeCycle) {
          await setDoc(
            doc(db, 'app_settings', 'barcode_cycle'),
            stripUndefined({
              id: 'barcode_cycle',
              token: data.barcodeCycle.token,
              updatedAt: data.barcodeCycle.updatedAt,
              resetTime: data.barcodeCycle.resetTime,
            })
          );
        }
      }
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, 'master_seed');
    }
  },

  async deleteUser(userId: string) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    try {
      await Promise.all([
        deleteDoc(doc(db, 'users', userId)).catch(() => {}),
        deleteDoc(doc(db, 'employees', userId)).catch(() => {}),
        deleteDoc(doc(db, 'admin_users', userId)).catch(() => {}),
      ]);
      await this.deleteRecordsByUserIds([userId]);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, `employees/${userId}`);
    }
  },

  async deleteUsers(userIds: string[]) {
    if (!isFirebaseConfigured || !auth.currentUser || userIds.length === 0) return;
    try {
      await Promise.all([
        ...userIds.map((uid) => deleteDoc(doc(db, 'users', uid)).catch(() => {})),
        ...userIds.map((uid) => deleteDoc(doc(db, 'employees', uid)).catch(() => {})),
        ...userIds.map((uid) => deleteDoc(doc(db, 'admin_users', uid)).catch(() => {})),
      ]);
      await this.deleteRecordsByUserIds(userIds);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.DELETE, 'employees');
    }
  },

  async deleteRecordsByUserIds(userIds: string[]) {
    if (!isFirebaseConfigured || !auth.currentUser || userIds.length === 0) return;
    const collectionsToClean = [
      'attendances',
      'attendance_records',
      'leave_requests',
      'remote_work_requests',
      'helpdesk_tickets',
      'notifications',
    ];
    try {
      for (const uid of userIds) {
        await Promise.all(
          collectionsToClean.map(async (colName) => {
            try {
              const q = query(collection(db, colName), where('userId', '==', uid));
              const snap = await getDocs(q);
              if (!snap.empty) {
                await Promise.all(
                  snap.docs.map((d) => deleteDoc(doc(db, colName, d.id)).catch(() => {}))
                );
              }
            } catch {
              // Ignore permission/index errors gracefully when not signed into Google Admin
            }
          })
        );
      }
    } catch (err) {
      console.warn('Firebase deleteRecordsByUserIds warning:', err);
    }
  },

  // ====================================================================
  // 10. EMPLOYEES COLLECTION (Master Data & Dynamic Login by NIK)
  // ====================================================================

  async seedEmployeesIfEmpty(initialUsers: User[], deletedIds: string[] = []) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const deletedSet = new Set(deletedIds);
    try {
      if (typeof localStorage !== 'undefined') {
        const storedDeleted: string[] = JSON.parse(localStorage.getItem('sipres_deleted_users') || '[]');
        storedDeleted.forEach((id) => deletedSet.add(id));
      }
    } catch {}

    const allowedUsers = initialUsers.filter(
      (u) =>
        u.role === 'admin' ||
        u.role === 'manager' ||
        u.id === 'usr-admin-1' ||
        u.id === 'usr-hrd-1' ||
        !deletedSet.has(u.id)
    );
    if (allowedUsers.length === 0) return;

    try {
      const colRef = collection(db, 'employees');
      const snap = await getDocs(colRef);
      if (snap.empty) {
        for (const u of allowedUsers) {
          await setDoc(doc(db, 'employees', u.id), stripUndefined(u));
        }
      } else {
        for (const u of allowedUsers) {
          const docRef = doc(db, 'employees', u.id);
          const docSnap = await getDoc(docRef).catch(() => null);
          if (docSnap && docSnap.exists()) {
            const data = docSnap.data();
            if (data.name?.includes('Diana') || data.name?.includes('Rian')) {
              await setDoc(docRef, stripUndefined(u), { merge: true }).catch(() => {});
            }
          } else {
            await setDoc(docRef, stripUndefined(u)).catch(() => {});
          }
        }
      }
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, 'employees');
    }
  },

  async checkNikExists(nik: string, excludeUserId?: string): Promise<boolean> {
    if (!isFirebaseConfigured || !auth.currentUser) return false;
    const normalizedTarget = nik.trim().replace(/[^a-z0-9]/gi, '').toLowerCase();
    if (!normalizedTarget) return false;

    const deletedSet = new Set<string>();
    try {
      if (typeof localStorage !== 'undefined') {
        const storedDeleted: string[] = JSON.parse(localStorage.getItem('sipres_deleted_users') || '[]');
        storedDeleted.forEach((id) => deletedSet.add(id));
      }
    } catch {}

    try {
      const cols =
        auth.currentUser.email === 'projectrifaazharr@gmail.com'
          ? ['employees', 'users']
          : ['employees'];
      for (const colName of cols) {
        const snap = await getDocs(collection(db, colName)).catch(() => null);
        if (snap && !snap.empty) {
          for (const d of snap.docs) {
            const u = d.data() as User;
            const uid = u.id || d.id;
            if (deletedSet.has(uid)) continue;
            if (excludeUserId && uid === excludeUserId) continue;
            const uNikNormalized = (u.nik || '').trim().replace(/[^a-z0-9]/gi, '').toLowerCase();
            if (uNikNormalized && uNikNormalized === normalizedTarget) {
              return true;
            }
          }
        }
      }
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.LIST, 'employees');
    }
    return false;
  },

  async findEmployeeByNikOrId(nikOrId: string, fallbackUsers?: User[]): Promise<User | null> {
    if (!isFirebaseConfigured || !auth.currentUser) return null;
    const cleanQuery = nikOrId.trim();
    const upperQuery = cleanQuery.toUpperCase();

    try {
      const employeesRef = collection(db, 'employees');

      const directDoc = await getDoc(doc(db, 'employees', cleanQuery));
      if (directDoc.exists()) {
        return directDoc.data() as User;
      }

      const qNik = query(employeesRef, where('nik', '==', cleanQuery));
      const qSnap = await getDocs(qNik);
      if (!qSnap.empty) {
        return qSnap.docs[0].data() as User;
      }

      if (upperQuery !== cleanQuery) {
        const qUpper = query(employeesRef, where('nik', '==', upperQuery));
        const qUpperSnap = await getDocs(qUpper);
        if (!qUpperSnap.empty) {
          return qUpperSnap.docs[0].data() as User;
        }
      }

      const qId = query(employeesRef, where('id', '==', cleanQuery));
      const qIdSnap = await getDocs(qId);
      if (!qIdSnap.empty) {
        return qIdSnap.docs[0].data() as User;
      }

      const allDocs = await getDocs(employeesRef);
      if (allDocs.empty && fallbackUsers && fallbackUsers.length > 0) {
        for (const u of fallbackUsers) {
          await setDoc(doc(db, 'employees', u.id), stripUndefined(u));
        }
        for (const u of fallbackUsers) {
          const uNik = (u.nik || '').toUpperCase();
          const uName = (u.name || '').toUpperCase();
          const uId = (u.id || '').toUpperCase();
          if (uNik === upperQuery || uId === upperQuery || uName.includes(upperQuery)) {
            return u;
          }
        }
      }

      if (!allDocs.empty) {
        for (const d of allDocs.docs) {
          const u = d.data() as User;
          const uNik = (u.nik || '').toUpperCase();
          const uName = (u.name || '').toUpperCase();
          const uId = (u.id || '').toUpperCase();
          const uNikDigits = (u.nik || '').replace(/[^0-9]/g, '');
          const digitsQuery = cleanQuery.replace(/[^0-9]/g, '');

          if (
            uNik === upperQuery ||
            uId === upperQuery ||
            (digitsQuery.length >= 4 && uNikDigits === digitsQuery) ||
            uName.includes(upperQuery)
          ) {
            return u;
          }
        }
      }

      if (auth.currentUser.email === 'projectrifaazharr@gmail.com') {
        const usersRef = collection(db, 'users');
        const uSnap = await getDocs(query(usersRef, where('nik', '==', cleanQuery)));
        if (!uSnap.empty) {
          return uSnap.docs[0].data() as User;
        }
      }

      return null;
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.GET, `employees/${cleanQuery}`);
      return null;
    }
  },

  subscribeEmployees(onUpdate: (employees: User[]) => void) {
    if (!isFirebaseConfigured || !auth.currentUser) return () => {};
    const colRef = collection(db, 'employees');
    return onSnapshot(
      colRef,
      (snapshot) => {
        const map = new Map<string, User>();
        snapshot.docs.forEach((d) => {
          const data = d.data() as User;
          if (data && data.id) {
            map.set(data.id, data);
          }
        });
        onUpdate(Array.from(map.values()));
      },
      (error) => {
        safeHandleFirestoreError(error, OperationType.LIST, 'employees');
      }
    );
  },

  async addEmployee(user: User) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const currentUid = auth.currentUser.uid;
    try {
      const payload = stripUndefined({
        ...user,
        authUid: user.authUid || currentUid,
      });
      const writes: Promise<void>[] = [setDoc(doc(db, 'employees', user.id), payload, { merge: true })];
      if (
        currentUid === user.id ||
        isPrivilegedFirebaseAccount()
      ) {
        writes.push(setDoc(doc(db, 'users', user.id), payload, { merge: true }).catch(() => {}));
      }
      await Promise.all(writes);
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.WRITE, `employees/${user.id}`);
    }
  },

  async updateEmployee(userId: string, data: Partial<User>, fullUser?: User) {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    const currentUid = auth.currentUser.uid;
    try {
      const payload = stripUndefined(data);
      const empRef = doc(db, 'employees', userId);
      try {
        await updateDoc(empRef, payload);
      } catch {
        if (fullUser) {
          await setDoc(
            empRef,
            stripUndefined({
              ...fullUser,
              ...payload,
              authUid: fullUser.authUid || currentUid,
            }),
            { merge: true }
          );
        }
      }
      if (
        currentUid === userId ||
        isPrivilegedFirebaseAccount()
      ) {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, payload).catch(async () => {
          if (fullUser) {
            await setDoc(
              userRef,
              stripUndefined({
                ...fullUser,
                ...payload,
                authUid: fullUser.authUid || currentUid,
              }),
              { merge: true }
            ).catch(() => {});
          }
        });
      }
    } catch (err) {
      safeHandleFirestoreError(err, OperationType.UPDATE, `employees/${userId}`);
    }
  },

  async syncLocalUsersToFirestore(localUsers: User[]) {
    if (!isFirebaseConfigured || !auth.currentUser || !isPrivilegedFirebaseAccount()) return;
    const currentUid = auth.currentUser.uid;
    try {
      const snap = await getDocs(collection(db, 'employees'));
      const existingIds = new Set(snap.docs.map((d) => d.id));
      for (const u of localUsers) {
        if (!existingIds.has(u.id)) {
          await setDoc(
            doc(db, 'employees', u.id),
            stripUndefined({
              ...u,
              authUid: u.authUid || currentUid,
            }),
            { merge: true }
          ).catch(() => {});
        }
      }
    } catch (err) {
      console.warn('syncLocalUsersToFirestore warning:', err);
    }
  },

  async cleanupWorkspaceToSingleEmployee(keepUsers: User[]) {
    if (!isFirebaseConfigured || !auth.currentUser || !isPrivilegedFirebaseAccount()) return;
    const currentUid = auth.currentUser.uid;
    const keepIds = new Set(keepUsers.map((u) => u.id));
    try {
      // 1. Clean employees & users collections so only keepUsers remain
      for (const colName of ['employees', 'users'] as const) {
        const snap = await getDocs(collection(db, colName)).catch(() => null);
        if (snap) {
          await Promise.all(
            snap.docs
              .filter((d) => !keepIds.has(d.id))
              .map((d) => deleteDoc(doc(db, colName, d.id)).catch(() => {}))
          );
        }
      }

      // 2. Ensure keepUsers exist cleanly in Firestore
      for (const u of keepUsers) {
        const payload = stripUndefined({
          ...u,
          authUid: u.authUid || currentUid,
        });
        await setDoc(doc(db, 'employees', u.id), payload, { merge: true }).catch(() => {});
        await setDoc(doc(db, 'users', u.id), payload, { merge: true }).catch(() => {});
      }

      // 3. Remove legacy admin_users doc if present
      await deleteDoc(doc(db, 'admin_users', 'usr-admin-01')).catch(() => {});

      // 4. Clear stale operational test collections for clean start
      const collectionsToReset = [
        'attendances',
        'attendance_records',
        'leave_requests',
        'remote_work_requests',
        'helpdesk_tickets',
        'notifications',
      ];
      await Promise.all(
        collectionsToReset.map(async (colName) => {
          const snap = await getDocs(collection(db, colName)).catch(() => null);
          if (snap && !snap.empty) {
            await Promise.all(
              snap.docs.map((d) => deleteDoc(doc(db, colName, d.id)).catch(() => {}))
            );
          }
        })
      );
    } catch (err) {
      console.warn('cleanupWorkspaceToSingleEmployee warning:', err);
    }
  },

  async fetchAllSnapshot(userRole: string): Promise<{
    employees?: User[];
    attendances?: AttendanceRecord[];
    leaveRequests?: LeaveRequest[];
    remoteWorkRequests?: RemoteWorkRequest[];
    helpdeskTickets?: HelpdeskTicket[];
    offices?: OfficeLocation[];
    shifts?: Shift[];
    notifications?: NotificationItem[];
    companyProfile?: Partial<CompanyProfile>;
    barcodeCycle?: { token: string; updatedAt: string; resetTime?: string };
  } | null> {
    if (!isFirebaseConfigured || !auth.currentUser) return null;
    const isPrivileged = userRole === 'admin' || userRole === 'manager' || isPrivilegedFirebaseAccount();

    try {
      const [
        empSnap,
        attRecSnap,
        attSnap,
        leaveSnap,
        remoteSnap,
        helpdeskSnap,
        officeSnap,
        shiftSnap,
        notifSnap,
        settingsSnap,
      ] = await Promise.all([
        getDocs(collection(db, 'employees')).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'attendance_records')
            : query(collection(db, 'attendance_records'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'attendances')
            : query(collection(db, 'attendances'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'leave_requests')
            : query(collection(db, 'leave_requests'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'remote_work_requests')
            : query(collection(db, 'remote_work_requests'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'helpdesk_tickets')
            : query(collection(db, 'helpdesk_tickets'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(collection(db, 'offices')).catch(() => null),
        getDocs(collection(db, 'shifts')).catch(() => null),
        getDocs(
          isPrivileged
            ? collection(db, 'notifications')
            : query(collection(db, 'notifications'), where('authUid', '==', auth.currentUser.uid))
        ).catch(() => null),
        getDocs(collection(db, 'app_settings')).catch(() => null),
      ]);

      const employees = empSnap ? empSnap.docs.map((d) => d.data() as User) : undefined;
      const attMap = new Map<string, AttendanceRecord>();
      attSnap?.docs.forEach((d) => attMap.set(d.id, d.data() as AttendanceRecord));
      attRecSnap?.docs.forEach((d) => attMap.set(d.id, d.data() as AttendanceRecord));
      const attendances = attRecSnap || attSnap ? Array.from(attMap.values()) : undefined;

      const leaveRequests = leaveSnap ? leaveSnap.docs.map((d) => d.data() as LeaveRequest) : undefined;
      const remoteWorkRequests = remoteSnap
        ? remoteSnap.docs.map((d) => d.data() as RemoteWorkRequest)
        : undefined;
      const helpdeskTickets: HelpdeskTicket[] | undefined = helpdeskSnap
        ? await Promise.all(
            helpdeskSnap.docs.map(async (d) => {
              const data = d.data() as Omit<HelpdeskTicket, 'messages'> & { messages?: HelpdeskMessage[] };
              let msgs: HelpdeskMessage[] = Array.isArray(data.messages) ? data.messages : [];
              try {
                const msgSnap = await getDocs(
                  query(collection(db, 'helpdesk_tickets', d.id, 'messages'), orderBy('timestamp', 'asc'))
                );
                if (!msgSnap.empty) {
                  const subMsgs = msgSnap.docs.map((m) => m.data() as HelpdeskMessage);
                  const msgMap = new Map<string, HelpdeskMessage>();
                  msgs.forEach((m) => msgMap.set(m.id, m));
                  subMsgs.forEach((m) => msgMap.set(m.id, m));
                  msgs = Array.from(msgMap.values()).sort((a, b) =>
                    (a.timestamp || '').localeCompare(b.timestamp || '')
                  );
                }
              } catch {
                // Keep embedded or empty messages gracefully
              }
              return {
                ...data,
                messages: msgs,
              } as HelpdeskTicket;
            })
          )
        : undefined;
      const offices = officeSnap ? officeSnap.docs.map((d) => d.data() as OfficeLocation) : undefined;
      const shifts = shiftSnap ? shiftSnap.docs.map((d) => d.data() as Shift) : undefined;
      const notifications = notifSnap ? notifSnap.docs.map((d) => d.data() as NotificationItem) : undefined;

      let companyProfile: Partial<CompanyProfile> | undefined;
      let barcodeCycle: { token: string; updatedAt: string; resetTime?: string } | undefined;
      settingsSnap?.docs.forEach((d) => {
        const data = d.data();
        if (d.id === 'company_profile') {
          companyProfile = {
            companyName: data.companyName || undefined,
            appBrandName: data.appBrandName || undefined,
            website: data.website || undefined,
            email: data.email || undefined,
            phone: data.phone || undefined,
            address: data.address || undefined,
          };
        }
        if (d.id === 'barcode_cycle' && (data.token || data.resetTime)) {
          barcodeCycle = {
            token: data.token || '',
            updatedAt: data.updatedAt || '',
            resetTime: data.resetTime || undefined,
          };
        }
      });

      return {
        employees,
        attendances,
        leaveRequests,
        remoteWorkRequests,
        helpdeskTickets,
        offices,
        shifts,
        notifications,
        companyProfile,
        barcodeCycle,
      };
    } catch (err) {
      console.warn('fetchAllSnapshot warning:', err);
      return null;
    }
  },

  // ====================================================================
  // 11. ADMIN VERIFICATION (PIN & Firestore admin_users)
  // ====================================================================

  async seedAdminUsersIfEmpty() {
    if (!isFirebaseConfigured || !auth.currentUser) return;
    try {
      const snap = await getDocs(collection(db, 'admin_users'));
      if (snap.empty) {
        await setDoc(doc(db, 'admin_users', 'usr-admin-1'), {
          id: 'usr-admin-1',
          name: 'Rifa Azhar Rahmadhan',
          email: 'rifa.azhar@hadirku.co.id',
          pin: '1234',
          role: 'admin',
          department: 'Human Resources & General Affairs',
          position: 'System Administrator & HR Lead',
        });
      }
    } catch (e) {
      safeHandleFirestoreError(e, OperationType.WRITE, 'admin_users');
    }
  },

  async verifyAdminPinOrFirestore(pin: string): Promise<boolean> {
    const trimmed = pin.trim();
    let customAdminPin: string | null = null;
    try {
      customAdminPin = localStorage.getItem('sipres_admin_pin');
    } catch {}
    if (customAdminPin) {
      if (trimmed === customAdminPin) return true;
    } else if (trimmed === '1234' || trimmed === '123456') {
      return true;
    }
    if (!isFirebaseConfigured || !auth.currentUser) return false;
    try {
      const q = query(collection(db, 'admin_users'), where('pin', '==', trimmed));
      const snap = await getDocs(q);
      if (!snap.empty) {
        return true;
      }
      const direct = await getDoc(doc(db, 'admin_users', trimmed));
      if (direct.exists()) {
        return true;
      }
    } catch (e) {
      safeHandleFirestoreError(e, OperationType.GET, 'admin_users');
    }
    return false;
  },
};
