import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  FileText,
  MapPin,
  MessageSquare,
  Navigation,
  Send,
  Star,
  Upload,
  X,
} from "lucide-react";
import api from "../api/client";
import { useApp } from "../context/AppContext";
import { StatusPill } from "./ui";

const TIMELINE_STEPS = [
  "REQUESTED",
  "ACCEPTED",
  "ON_THE_WAY",
  "ARRIVED",
  "IN_PROGRESS",
  "COMPLETED",
  "PAID",
];

export default function BookingDetailModal({ booking: initialBooking, onClose, onUpdated }) {
  const { session, user, socket, notify } = useApp();
  const [booking, setBooking] = useState(initialBooking);
  const [messages, setMessages] = useState([]);
  const [msgText, setMsgText] = useState("");
  const [quotations, setQuotations] = useState([]);
  const [quoteForm, setQuoteForm] = useState({ estimated_price: "", description: "", expected_duration: "1-2 hours" });
  const [reviewForm, setReviewForm] = useState({ rating: 5, comment: "" });
  const [disputeForm, setDisputeForm] = useState({ reason: "", description: "" });
  const [showDispute, setShowDispute] = useState(false);
  const [invoice, setInvoice] = useState(null);
  const [finalAmount, setFinalAmount] = useState(initialBooking.estimated_amount || "");
  const [liveLoc, setLiveLoc] = useState(null);

  const refreshDetails = async () => {
    try {
      const [bRes, mRes, qRes] = await Promise.all([
        api.get(`/api/bookings/${booking.id}`),
        api.get(`/api/bookings/${booking.id}/messages`).catch(() => ({ data: [] })),
        api.get(`/api/bookings/${booking.id}/quotations`).catch(() => ({ data: [] })),
      ]);
      setBooking(bRes.data);
      setMessages(mRes.data || []);
      setQuotations(qRes.data || []);
      onUpdated?.(bRes.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    refreshDetails();
  }, [initialBooking.id]);

  useEffect(() => {
    if (!socket || !session?.access_token) return;
    socket.emit("join_booking", { access_token: session.access_token, booking_id: booking.id });

    const onBookingUpdate = (updated) => {
      if (updated.id === booking.id) {
        setBooking(updated);
        onUpdated?.(updated);
      }
    };
    const onNewMessage = (msg) => {
      if (msg.booking_id === booking.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    };
    const onLocationUpdate = (loc) => {
      if (loc.booking_id === booking.id) {
        setLiveLoc(loc);
      }
    };

    socket.on("booking_updated", onBookingUpdate);
    socket.on("new_message", onNewMessage);
    socket.on("location_updated", onLocationUpdate);
    return () => {
      socket.off("booking_updated", onBookingUpdate);
      socket.off("new_message", onNewMessage);
      socket.off("location_updated", onLocationUpdate);
    };
  }, [socket, session?.access_token, booking.id]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim()) return;
    try {
      const res = await api.post(`/api/bookings/${booking.id}/messages`, { body: msgText });
      setMessages((prev) => (prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]));
      setMsgText("");
    } catch (err) {
      notify(err.response?.data?.error || "Could not send message", "error");
    }
  };

  const updateStatus = async (status) => {
    try {
      const body = { status };
      if (status === "COMPLETED" && finalAmount) body.final_amount = Number(finalAmount);
      const res = await api.put(`/api/bookings/${booking.id}/status`, body);
      setBooking(res.data);
      onUpdated?.(res.data);
      notify(`Booking marked ${status}`);
    } catch (err) {
      notify(err.response?.data?.error || "Status update failed", "error");
    }
  };

  const submitQuotation = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/api/bookings/${booking.id}/quotations`, quoteForm);
      setQuotations((prev) => [res.data, ...prev]);
      setQuoteForm({ estimated_price: "", description: "", expected_duration: "1-2 hours" });
      notify("Quotation submitted to customer");
    } catch (err) {
      notify(err.response?.data?.error || "Failed to submit quotation", "error");
    }
  };

  const acceptQuotation = async (quotationId) => {
    try {
      const res = await api.post(`/api/quotations/${quotationId}/accept`);
      setBooking(res.data.booking);
      onUpdated?.(res.data.booking);
      refreshDetails();
      notify("Quotation accepted and professional assigned!");
    } catch (err) {
      notify(err.response?.data?.error || "Failed to accept quotation", "error");
    }
  };

  const payNow = async () => {
    try {
      const orderRes = await api.post("/api/payments/create-order", { booking_id: booking.id });
      const { order_id, payment, test_checkout_hint } = orderRes.data;
      if (test_checkout_hint) {
        const verifyRes = await api.post("/api/payments/verify", {
          razorpay_order_id: order_id,
          razorpay_payment_id: test_checkout_hint.razorpay_payment_id,
          razorpay_signature: test_checkout_hint.razorpay_signature,
        });
        setBooking(verifyRes.data.booking);
        onUpdated?.(verifyRes.data.booking);
        const invRes = await api.get(`/api/payments/${payment.id}/invoice`);
        setInvoice(invRes.data);
        notify(`Payment verified! Invoice ${invRes.data.invoice_number} issued.`);
      } else {
        notify(`Razorpay order ${order_id} created. Launch checkout with key ${orderRes.data.razorpay_key_id}.`);
      }
    } catch (err) {
      notify(err.response?.data?.error || "Payment failed", "error");
    }
  };

  const submitReview = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/reviews", { booking_id: booking.id, ...reviewForm });
      notify("Thank you! Your review has been published.");
    } catch (err) {
      notify(err.response?.data?.error || "Could not submit review", "error");
    }
  };

  const submitDispute = async (e) => {
    e.preventDefault();
    try {
      await api.post("/api/disputes", { booking_id: booking.id, ...disputeForm });
      setShowDispute(false);
      refreshDetails();
      notify("Dispute submitted for admin review.");
    } catch (err) {
      notify(err.response?.data?.error || "Could not submit dispute", "error");
    }
  };

  const sendLocationPing = async () => {
    try {
      const lat = 11.0168 + (Math.random() - 0.5) * 0.02;
      const lng = 76.9558 + (Math.random() - 0.5) * 0.02;
      const res = await api.post(`/api/bookings/${booking.id}/location`, { lat, lng });
      setLiveLoc(res.data);
      notify(`Live location shared (ETA ~${res.data.eta_minutes} mins)`);
    } catch (err) {
      notify(err.response?.data?.error || "Location update failed", "error");
    }
  };

  const uploadCompletionImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subfolder", "bookings");
      const up = await api.post("/api/uploads", fd);
      await api.post(`/api/bookings/${booking.id}/images`, {
        file_url: up.data.file_url,
        image_type: user.role === "professional" ? "COMPLETION" : "ISSUE",
      });
      refreshDetails();
      notify("Photo uploaded to booking");
    } catch (err) {
      notify(err.response?.data?.error || "Upload failed", "error");
    }
  };

  const stepIdx = TIMELINE_STEPS.indexOf(booking.status);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-card w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-widest text-teal-300">
                {booking.public_id}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] font-semibold text-slate-300">
                {booking.booking_type}
              </span>
              <StatusPill status={booking.status} />
            </div>
            <h2 className="text-2xl font-extrabold text-white mt-2">{booking.service}</h2>
            <p className="text-xs sm:text-sm text-slate-400 flex items-center gap-1.5 mt-1">
              <MapPin className="w-4 h-4 text-teal-400" />
              {booking.address}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Timeline */}
        <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
          {TIMELINE_STEPS.map((st, idx) => {
            const reached = stepIdx >= idx;
            return (
              <div
                key={st}
                className={`rounded-xl p-2 text-center text-[10px] font-bold border transition ${
                  reached
                    ? "bg-gradient-to-b from-teal-400/20 to-teal-500/5 border-teal-400/40 text-teal-200"
                    : "bg-white/[0.02] border-white/5 text-slate-500"
                }`}
              >
                {st.replaceAll("_", " ")}
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#07111e] border border-white/10 p-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Authoritative Amount</span>
                <span className="font-extrabold text-white tabular-nums">
                  ₹{Number(booking.final_amount || booking.estimated_amount || 0).toFixed(2)}
                </span>
              </div>
              {booking.eta_minutes && (
                <div className="flex justify-between">
                  <span className="text-slate-400">Live ETA</span>
                  <span className="font-bold text-cyan-300">~{booking.eta_minutes} mins</span>
                </div>
              )}
              {booking.description && (
                <p className="text-slate-300 text-xs pt-2.5 border-t border-white/10 leading-relaxed">
                  {booking.description}
                </p>
              )}
            </div>

            {(liveLoc || booking.eta_minutes) && (
              <div className="rounded-2xl bg-gradient-to-br from-teal-500/15 to-[#07111e] border border-teal-400/30 p-4 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold text-teal-300">
                  <Navigation className="w-4 h-4" /> Live Tracking &amp; ETA
                </div>
                {liveLoc ? (
                  <p className="text-slate-200">
                    Coordinates: {liveLoc.lat.toFixed(4)}, {liveLoc.lng.toFixed(4)} · {liveLoc.distance_km ?? "—"} km away · ETA {liveLoc.eta_minutes} mins
                  </p>
                ) : (
                  <p className="text-slate-200">Estimated arrival in {booking.eta_minutes} minutes.</p>
                )}
              </div>
            )}

            {user?.role === "professional" && (
              <div className="rounded-2xl bg-[#07111e] border border-white/10 p-4 space-y-3">
                <h3 className="text-sm font-bold text-white">Job Controls</h3>
                <div className="flex flex-wrap gap-2">
                  {!booking.professional_id && ["REQUESTED", "SEARCHING"].includes(booking.status) && (
                    <button
                      type="button"
                      onClick={() => updateStatus("ACCEPTED")}
                      className="glow-btn px-3.5 py-1.5 rounded-xl text-xs"
                    >
                      Accept Job
                    </button>
                  )}
                  {booking.professional_id === user.id && booking.status === "ACCEPTED" && (
                    <button
                      type="button"
                      onClick={() => updateStatus("ON_THE_WAY")}
                      className="glow-btn px-3.5 py-1.5 rounded-xl text-xs"
                    >
                      Start Travel (On the way)
                    </button>
                  )}
                  {booking.professional_id === user.id && booking.status === "ON_THE_WAY" && (
                    <button
                      type="button"
                      onClick={() => updateStatus("ARRIVED")}
                      className="glow-btn px-3.5 py-1.5 rounded-xl text-xs"
                    >
                      Mark Arrived
                    </button>
                  )}
                  {booking.professional_id === user.id && booking.status === "ARRIVED" && (
                    <button
                      type="button"
                      onClick={() => updateStatus("IN_PROGRESS")}
                      className="glow-btn px-3.5 py-1.5 rounded-xl text-xs"
                    >
                      Start Work
                    </button>
                  )}
                  {booking.professional_id === user.id && ["ACCEPTED", "ON_THE_WAY", "ARRIVED", "IN_PROGRESS"].includes(booking.status) && (
                    <button
                      type="button"
                      onClick={sendLocationPing}
                      className="px-3.5 py-1.5 rounded-xl border border-teal-400/40 text-teal-300 text-xs font-semibold hover:bg-teal-400/10"
                    >
                      Share Live GPS
                    </button>
                  )}
                </div>

                {booking.professional_id === user.id && booking.status === "IN_PROGRESS" && (
                  <div className="flex items-center gap-2 pt-2.5 border-t border-white/10">
                    <input
                      type="number"
                      value={finalAmount}
                      onChange={(e) => setFinalAmount(e.target.value)}
                      placeholder="Final ₹"
                      className="w-28 bg-[#0b1727] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateStatus("COMPLETED")}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-400 text-[#031518] text-xs font-bold"
                    >
                      Complete Job
                    </button>
                  </div>
                )}

                {!booking.professional_id && ["REQUESTED", "SEARCHING"].includes(booking.status) && (
                  <form onSubmit={submitQuotation} className="space-y-2 pt-2.5 border-t border-white/10">
                    <div className="text-xs font-semibold text-slate-300">Submit Quotation</div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        required
                        placeholder="Price (₹)"
                        value={quoteForm.estimated_price}
                        onChange={(e) => setQuoteForm({ ...quoteForm, estimated_price: e.target.value })}
                        className="bg-[#0b1727] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                      <input
                        placeholder="Duration (e.g. 2 hrs)"
                        value={quoteForm.expected_duration}
                        onChange={(e) => setQuoteForm({ ...quoteForm, expected_duration: e.target.value })}
                        className="bg-[#0b1727] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                      />
                    </div>
                    <input
                      required
                      placeholder="Scope & materials note..."
                      value={quoteForm.description}
                      onChange={(e) => setQuoteForm({ ...quoteForm, description: e.target.value })}
                      className="w-full bg-[#0b1727] border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white"
                    />
                    <button className="px-3.5 py-1.5 rounded-xl bg-teal-400/20 border border-teal-400/40 text-teal-200 text-xs font-bold">
                      Send Quotation
                    </button>
                  </form>
                )}
              </div>
            )}

            {quotations.length > 0 && (
              <div className="rounded-2xl bg-[#07111e] border border-white/10 p-4 space-y-2">
                <h3 className="text-sm font-bold text-white">Quotations ({quotations.length})</h3>
                {quotations.map((q) => (
                  <div key={q.id} className="p-3 rounded-xl bg-[#0b1727] border border-white/10 text-xs flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-white">
                        {q.professional_name} · ₹{q.total_price.toFixed(2)}
                      </div>
                      <div className="text-slate-400">{q.description} ({q.expected_duration})</div>
                    </div>
                    {user?.role === "customer" && q.status === "PENDING" && !booking.professional_id ? (
                      <button
                        type="button"
                        onClick={() => acceptQuotation(q.id)}
                        className="glow-btn px-3 py-1.5 rounded-lg"
                      >
                        Select
                      </button>
                    ) : (
                      <StatusPill status={q.status} />
                    )}
                  </div>
                ))}
              </div>
            )}

            {user?.role === "customer" && (
              <div className="flex flex-wrap gap-2">
                {booking.status === "COMPLETED" && (
                  <button
                    type="button"
                    onClick={payNow}
                    className="glow-btn flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs"
                  >
                    <CreditCard className="w-4 h-4" /> Pay ₹{Number(booking.final_amount || booking.estimated_amount || 399).toFixed(2)} (Test Razorpay)
                  </button>
                )}
                {!["COMPLETED", "PAID", "CANCELLED", "REFUNDED"].includes(booking.status) && (
                  <button
                    type="button"
                    onClick={() => updateStatus("CANCELLED")}
                    className="px-3.5 py-2 rounded-xl border border-rose-400/40 text-rose-300 text-xs font-semibold hover:bg-rose-400/10"
                  >
                    Cancel Booking
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowDispute(!showDispute)}
                  className="flex items-center gap-1 px-3.5 py-2 rounded-xl border border-amber-400/30 text-amber-300 text-xs font-semibold hover:bg-amber-400/10"
                >
                  <AlertTriangle className="w-3.5 h-3.5" /> Raise Dispute
                </button>
              </div>
            )}

            {invoice && (
              <div className="rounded-2xl bg-emerald-950/40 border border-emerald-400/30 p-3.5 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                  <FileText className="w-4 h-4" /> Invoice {invoice.invoice_number}
                </div>
                <p className="text-slate-200">
                  Paid ₹{invoice.amount.toFixed(2)} INR · Service: {invoice.service} · City: {invoice.city}
                </p>
              </div>
            )}

            {showDispute && (
              <form onSubmit={submitDispute} className="rounded-2xl bg-[#07111e] border border-amber-400/30 p-4 space-y-2 text-xs">
                <input
                  required
                  placeholder="Dispute reason"
                  value={disputeForm.reason}
                  onChange={(e) => setDisputeForm({ ...disputeForm, reason: e.target.value })}
                  className="w-full bg-[#0b1727] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
                <textarea
                  required
                  placeholder="Describe the issue..."
                  value={disputeForm.description}
                  onChange={(e) => setDisputeForm({ ...disputeForm, description: e.target.value })}
                  className="w-full bg-[#0b1727] border border-white/15 rounded-xl px-3 py-2 text-white"
                />
                <button className="px-3.5 py-1.5 rounded-xl bg-amber-400 text-[#031518] font-bold">Submit Dispute</button>
              </form>
            )}

            {user?.role === "customer" && ["COMPLETED", "PAID"].includes(booking.status) && booking.professional_id && (
              <form onSubmit={submitReview} className="rounded-2xl bg-[#07111e] border border-white/10 p-4 space-y-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Star className="w-4 h-4 text-amber-400" /> Rate Professional
                </h3>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewForm({ ...reviewForm, rating: n })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                        reviewForm.rating >= n ? "bg-amber-400 text-[#031518]" : "bg-white/5 text-slate-400"
                      }`}
                    >
                      {n}★
                    </button>
                  ))}
                </div>
                <input
                  placeholder="Share your experience..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                  className="w-full bg-[#0b1727] border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                />
                <button className="glow-btn px-3.5 py-1.5 rounded-xl text-xs">
                  Submit Review
                </button>
              </form>
            )}

            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 text-xs text-slate-300 cursor-pointer hover:border-teal-400/40">
              <Upload className="w-3.5 h-3.5 text-teal-400" />
              <span>Attach {user?.role === "professional" ? "Completion" : "Issue"} Photo</span>
              <input type="file" accept="image/*" onChange={uploadCompletionImage} className="hidden" />
            </label>
          </div>

          <div className="rounded-2xl bg-[#07111e] border border-white/10 p-4 flex flex-col h-[450px]">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <MessageSquare className="w-4 h-4 text-teal-400" />
                <span>Booking Chat</span>
              </div>
              <span className="text-[10px] font-semibold text-emerald-400">● Live Socket.IO</span>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
              {messages.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-10">
                  No messages yet. Conversations are private to this booking.
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.sender_id === user?.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                          mine
                            ? "bg-gradient-to-br from-teal-400 to-cyan-400 text-[#031518] font-medium rounded-br-sm"
                            : "bg-[#112238] text-slate-100 rounded-bl-sm border border-white/10"
                        }`}
                      >
                        <div className="text-[10px] opacity-70 mb-0.5 font-semibold">{m.sender_name}</div>
                        <div>{m.body}</div>
                      </div>
                      {mine && m.is_read && (
                        <span className="text-[10px] text-teal-400 mt-0.5 flex items-center gap-0.5">
                          <CheckCircle2 className="w-2.5 h-2.5" /> Read
                        </span>
                      )}
                    </div>
                  );
                })
              )}
            </div>
            <form onSubmit={sendMessage} className="flex gap-2 pt-3 border-t border-white/10">
              <input
                value={msgText}
                onChange={(e) => setMsgText(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-[#0b1727] border border-white/15 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-teal-400"
              />
              <button className="glow-btn px-3.5 py-2 rounded-xl">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
