import { useEffect, useRef, useState } from "react";
import { Send, ArrowLeft, Users, Shield, GraduationCap, Search, MessageSquare } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import Modal from "./Modal.jsx";
import Toast from "./Toast.jsx";
import { portalService } from "../services/portalService.js";

const ChatModal = ({ open, onClose, context }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  
  // Contacts and search states for Mentor/Admin
  const [contacts, setContacts] = useState([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeContact, setActiveContact] = useState(null);

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  };

  // Load contact list for Mentor or Admin
  const loadContacts = async () => {
    if (!open || !user || user.role === "student") return;
    setContactsLoading(true);
    setError("");
    try {
      if (user.role === "mentor") {
        // Fetch assigned students and admins
        const [studentRes, adminRes, companyAdminRes] = await Promise.all([
          portalService.mentorDashboard(),
          portalService.users("admin"),
          portalService.users("company-admin")
        ]);

        const studentContacts = (studentRes.data?.students || []).map((s) => ({
          _id: s.id,
          name: s.name,
          role: "student",
          internshipId: s.internshipId,
          domain: s.internshipDomain
        }));

        const adminContacts = [
          ...(adminRes.data?.users || []),
          ...(companyAdminRes.data?.users || [])
        ].map((u) => ({
          _id: u._id,
          name: u.name,
          role: u.role,
          domain: "Management"
        }));

        setContacts([...studentContacts, ...adminContacts]);
      } else if (["admin", "company-admin"].includes(user.role)) {
        // Fetch mentors
        const { data } = await portalService.users("mentor");
        const mentorContacts = (data.users || []).map((u) => ({
          _id: u._id,
          name: u.name,
          role: "mentor",
          domain: u.department || "Mentoring"
        }));
        setContacts(mentorContacts);
      }
    } catch (err) {
      console.error("Failed to load contacts", err);
      setError("Unable to load chat contacts.");
    } finally {
      setContactsLoading(false);
    }
  };

  // Load student's assigned mentor
  const loadStudentMentor = async () => {
    if (!open || !user || user.role !== "student") return;
    setLoading(true);
    setError("");
    try {
      const { data } = await portalService.studentDashboard();
      const mentorId = data.profile?.mentorUserId;
      const mentorName = data.profile?.mentor;
      const internshipId = data.profile?.internshipId;

      if (!mentorId) {
        setError("You do not have an assigned mentor to chat with.");
        return;
      }

      setActiveContact({
        _id: mentorId,
        name: mentorName || "Assigned Mentor",
        role: "mentor",
        internshipId
      });
    } catch (err) {
      console.error("Failed to load student mentor", err);
      setError("Unable to load mentor details.");
    } finally {
      setLoading(false);
    }
  };

  // Load message history with active contact
  const loadConversation = async () => {
    if (!activeContact) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = {};
      if (activeContact.internshipId) {
        params.internshipId = activeContact.internshipId;
      } else {
        params.studentId = activeContact._id;
      }
      const { data } = await portalService.chatConversation(params);
      setMessages(data.messages || []);
    } catch (err) {
      console.error("Failed to load chat messages", err);
      setError(err.response?.data?.message || "Unable to load chat messages.");
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // Run initial loading when modal opens
  useEffect(() => {
    if (!open) {
      setActiveContact(null);
      setContacts([]);
      setMessages([]);
      return;
    }

    if (context?.recipientId || context?.studentId || context?.internshipId) {
      setActiveContact({
        _id: context.recipientId || context.studentId,
        name: context.title?.replace("Chat with ", "") || "User",
        role: context.recipientId ? "user" : "student",
        internshipId: context.internshipId
      });
    } else if (user?.role === "student") {
      loadStudentMentor();
    } else {
      loadContacts();
    }
  }, [open, context]);

  // Load conversation when activeContact changes
  useEffect(() => {
    if (activeContact) {
      loadConversation();
    }
  }, [activeContact]);

  // Scroll to bottom when messages list updates
  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const handleSendMessage = async () => {
    const text = String(newMessage || "").trim();
    if (!text || !activeContact) return;
    setSending(true);
    setError("");

    try {
      const payload = {
        message: text
      };
      if (activeContact.internshipId) {
        payload.internshipId = activeContact.internshipId;
      } else {
        payload.studentId = activeContact._id;
      }

      const { data } = await portalService.sendChatMessage(payload);
      setMessages((current) => [...current, data.chatMessage]);
      setNewMessage("");
    } catch (err) {
      console.error("Failed to send message", err);
      setError(err.response?.data?.message || "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  const getRoleBadge = (role) => {
    if (role === "student") return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400";
    if (role === "mentor") return "bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-400";
    return "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400";
  };

  const getRoleIcon = (role) => {
    if (role === "student") return <GraduationCap size={16} className="text-emerald-500" />;
    if (role === "mentor") return <Users size={16} className="text-brand-orange" />;
    return <Shield size={16} className="text-brand-blue" />;
  };

  const filteredContacts = contacts.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.domain && c.domain.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <Modal
      open={open}
      title={
        activeContact && user?.role !== "student" ? (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveContact(null)}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <ArrowLeft size={18} />
            </button>
            <span className="truncate">{activeContact.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getRoleBadge(activeContact.role)}`}>
              {activeContact.role}
            </span>
          </div>
        ) : (
          "TalentBridge Messenger"
        )
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        {/* Contact Selection View (only for Mentor/Admin when no contact is selected) */}
        {!activeContact && user?.role !== "student" ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search contacts by name, role or domain..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-4 py-3 text-sm text-slate-900 shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-2 max-h-[380px] overflow-y-auto shadow-inner shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
              {contactsLoading ? (
                <div className="flex items-center justify-center py-20 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Loading contacts...
                </div>
              ) : filteredContacts.length === 0 ? (
                <div className="py-20 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                  No contacts found.
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredContacts.map((contact) => (
                    <button
                      key={contact._id}
                      onClick={() => setActiveContact(contact)}
                      className="flex w-full items-center justify-between rounded-2xl bg-white p-3.5 text-left border border-slate-100 hover:border-blue-500 hover:bg-blue-50/20 hover:scale-[1.01] transition-all duration-200 dark:bg-slate-950 dark:border-slate-900 dark:hover:bg-slate-800/50"
                    >
                      <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800">
                          {getRoleIcon(contact.role)}
                        </span>
                        <div>
                          <p className="text-sm font-extrabold text-slate-950 dark:text-white">{contact.name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold">{contact.domain || contact.role}</p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1">
                        Chat <MessageSquare size={13} />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Message Conversation View */
          <div className="space-y-4">
            <div className="rounded-3xl border border-slate-200 bg-slate-50 p-4 h-[350px] overflow-y-auto shadow-inner shadow-slate-200/50 dark:border-slate-800 dark:bg-slate-900 dark:shadow-none">
              {loading ? (
                <div className="flex items-center justify-center py-20 text-sm font-semibold text-slate-500 dark:text-slate-400">
                  Loading conversation...
                </div>
              ) : error ? (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700 dark:bg-rose-950/20 dark:border-rose-900 dark:text-rose-400">
                  {error}
                </div>
              ) : messages.length === 0 ? (
                <div className="py-20 text-center text-sm font-semibold text-slate-500 dark:text-slate-400">
                  No messages yet. Send a message to start chatting.
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((item) => {
                    const isMine = String(item.sender?._id || item.sender) === String(user?._id);
                    return (
                      <div key={item._id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[80%] rounded-3xl border px-4 py-3 text-sm shadow-sm ${
                          isMine
                            ? "bg-blue-600 text-white border-blue-500"
                            : "bg-white text-slate-800 border-slate-200 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-200"
                        }`}>
                          <div className={`text-[9px] uppercase tracking-[0.2em] mb-1 font-bold ${
                            isMine ? "text-blue-200" : "text-slate-400 dark:text-slate-500"
                          }`}>
                            {isMine ? "You" : item.sender?.name || "Peer"}
                          </div>
                          <div className="whitespace-pre-wrap break-words">{item.message}</div>
                          <div className={`mt-2 text-[9px] ${
                            isMine ? "text-blue-200/80" : "text-slate-400 dark:text-slate-500"
                          }`}>
                            {new Date(item.createdAt).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="chatMessage" className="sr-only">Message</label>
              <textarea
                id="chatMessage"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                rows={2}
                placeholder={
                  activeContact
                    ? `Message ${activeContact.name}...`
                    : "Type a message..."
                }
                className="w-full resize-none rounded-3xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 shadow-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] text-slate-400 font-bold dark:text-slate-500">
                  Messages automatically expire and delete after 3 days.
                </span>
                <button
                  type="button"
                  disabled={sending || !newMessage.trim() || !activeContact}
                  onClick={handleSendMessage}
                  className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={14} />
                  {sending ? "Sending..." : "Send"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <Toast message={error} type="error" />
    </Modal>
  );
};

export default ChatModal;
