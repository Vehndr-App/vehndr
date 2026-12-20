"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "../../../services/api";
import { EVENT_TYPES, VENDOR_CATEGORIES, normalizeEventType, normalizeVendorCategory, normalizeVendorCategories } from "../../../constants/categories";

const getRoleLabel = (role) => {
  if (role === "coordinator") return "Event Organizer";
  return role;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [verifiedFilter, setVerifiedFilter] = useState("");

  // Edit modal
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", role: "" });
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "customer",
    sendPasswordEmail: true,
    vendorProfile: { name: "", description: "", location: "", categories: [], eventTypes: [] }
  });
  const [creating, setCreating] = useState(false);

  // Impersonation
  const [impersonating, setImpersonating] = useState(null);

  // Send password email
  const [sendingPasswordEmail, setSendingPasswordEmail] = useState(null);
  const [verifyingId, setVerifyingId] = useState(null);

  // Available vendor categories
  const vendorCategories = VENDOR_CATEGORIES;

  const fetchUsers = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page: page.toString(), per_page: "20" });
      if (search) params.append("search", search);
      if (roleFilter) params.append("role", roleFilter);
      if (verifiedFilter) params.append("verified", verifiedFilter);

      const res = await api(`/api/admin/users?${params.toString()}`);
      setUsers(res.users || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
      setError(null);
    } catch (err) {
      console.error("Failed to fetch users", err);
      setError(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, verifiedFilter]);

  useEffect(() => {
    fetchUsers(1);
  }, [fetchUsers]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchUsers(1);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setEditForm({
      name: user.name || "",
      email: user.email || "",
      role: user.role || "customer",
    });
  };

  const closeEditModal = () => {
    setEditingUser(null);
    setEditForm({ name: "", email: "", role: "" });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;

    try {
      setSaving(true);
      const res = await api(`/api/admin/users/${editingUser.id}`, {
        method: "PATCH",
        body: { user: editForm },
      });

      // Update local state
      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? res.user : u))
      );
      closeEditModal();
    } catch (err) {
      console.error("Failed to update user", err);
      alert(err.message || "Failed to update user");
    } finally {
      setSaving(false);
    }
  };

  const openDeleteModal = (user) => {
    setDeletingUser(user);
  };

  const closeDeleteModal = () => {
    setDeletingUser(null);
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;

    try {
      setDeleting(true);
      await api(`/api/admin/users/${deletingUser.id}`, { method: "DELETE" });

      // Remove from local state
      setUsers((prev) => prev.filter((u) => u.id !== deletingUser.id));
      closeDeleteModal();
    } catch (err) {
      console.error("Failed to delete user", err);
      alert(err.message || "Failed to delete user");
    } finally {
      setDeleting(false);
    }
  };

  const openCreateModal = () => {
    setCreateForm({
      name: "",
      email: "",
      password: "",
      role: "customer",
      sendPasswordEmail: true,
      vendorProfile: { name: "", description: "", location: "", categories: [], eventTypes: [] }
    });
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setCreateForm({
      name: "",
      email: "",
      password: "",
      role: "customer",
      sendPasswordEmail: true,
      vendorProfile: { name: "", description: "", location: "", categories: [], eventTypes: [] }
    });
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();

    try {
      setCreating(true);
      const { sendPasswordEmail, vendorProfile, ...userFields } = createForm;

      const body = {
        user: userFields,
        send_password_email: sendPasswordEmail
      };

      // Include vendor profile if creating a vendor
      if (userFields.role === "vendor" && vendorProfile.name) {
        body.vendor_profile = {
          name: vendorProfile.name,
          description: vendorProfile.description,
          location: vendorProfile.location,
          categories: normalizeVendorCategories(vendorProfile.categories),
          event_types: (vendorProfile.eventTypes || []).map(normalizeEventType).filter(Boolean)
        };
      }

      const res = await api("/api/admin/users", {
        method: "POST",
        body,
      });

      // Add to local state at the beginning
      setUsers((prev) => [res.user, ...prev]);
      closeCreateModal();
    } catch (err) {
      console.error("Failed to create user", err);
      alert(err.message || "Failed to create user");
    } finally {
      setCreating(false);
    }
  };

  const handleSendPasswordEmail = async (user) => {
    if (!confirm(`Send password setup email to ${user.email}?`)) return;

    try {
      setSendingPasswordEmail(user.id);
      await api(`/api/admin/users/${user.id}/send_password_setup`, {
        method: "POST",
      });
      alert("Password setup email sent successfully");
    } catch (err) {
      console.error("Failed to send password email", err);
      alert(err.message || "Failed to send password email");
    } finally {
      setSendingPasswordEmail(null);
    }
  };

  const handleVerifyEmail = async (user) => {
    if (!confirm(`Mark ${user.name || user.email} as verified? This skips the email link.`)) return;

    try {
      setVerifyingId(user.id);
      await api(`/api/admin/users/${user.id}/verify_email`, { method: "POST" });
      await fetchUsers(pagination.page);
    } catch (err) {
      console.error("Failed to verify user", err);
      alert(err.message || "Failed to mark as verified");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleImpersonate = async (user) => {
    if (!confirm(`Impersonate ${user.name || user.email}? You will view the app as this user.`)) return;

    try {
      setImpersonating(user.id);
      const res = await api(`/api/admin/users/${user.id}/impersonate`, {
        method: "POST",
      });
      if (res.token) {
        // Save admin token for later restoration
        const currentToken = localStorage.getItem("vehndr_token");
        localStorage.setItem("vehndr_admin_token", currentToken);
        // Set impersonation token
        localStorage.setItem("vehndr_token", res.token);
        // Full page redirect to reset all state
        window.location.href = "/";
      }
    } catch (err) {
      console.error("Failed to impersonate user", err);
      alert(err.message || "Failed to impersonate user");
      setImpersonating(null);
    }
  };

  const fieldClass =
    "w-full px-4 py-2.5 border border-[var(--gray-200)] rounded-2xl bg-white focus:outline-none focus:ring-2 focus:ring-black/10 focus:border-[var(--gray-300)]";
  const primaryBtnClass =
    "clay-login-submit inline-flex items-center justify-center gap-2 !h-11 !min-h-0 !rounded-[14px] px-5 text-[13px] font-bold disabled:opacity-50";
  const secondaryBtnClass =
    "h-11 rounded-[14px] border border-[var(--gray-200)] bg-white px-4 text-sm font-semibold text-[var(--gray-700)] hover:bg-[var(--gray-50)]";

  return (
    <div className="p-4 md:p-6 md:pl-8">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">Users</h1>
          <p className="text-[var(--gray-500)] mt-1">
            Search, edit, and manage everyone on Vehndr
          </p>
        </div>
        <button onClick={openCreateModal} className={primaryBtnClass}>
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create User
        </button>
      </div>

      {/* Filters */}
      <div className="clay-card !rounded-[24px] p-4 mb-5 bg-white/90">
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              placeholder="Search by name, email, or vendor name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={fieldClass}
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className={fieldClass + " md:w-44"}
          >
            <option value="">All Roles</option>
            <option value="customer">Customer</option>
            <option value="vendor">Vendor</option>
            <option value="coordinator">Event Organizer</option>
            <option value="admin">Admin</option>
          </select>
          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value)}
            className={fieldClass + " md:w-40"}
          >
            <option value="">All Status</option>
            <option value="true">Verified</option>
            <option value="false">Unverified</option>
          </select>
          <button type="submit" className={primaryBtnClass}>
            Search
          </button>
        </form>
      </div>

      {error && (
        <div className="clay-card !rounded-[20px] p-4 text-red-700 mb-5 bg-red-50/90">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="clay-card !rounded-[28px] overflow-hidden bg-white/90">
        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-pulse-soft inline-block">
              <div className="w-8 h-8 rounded-full bg-[var(--gray-200)]"></div>
            </div>
            <p className="text-[var(--gray-500)] mt-2">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-[var(--gray-500)]">
            No users found
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/70 border-b border-[var(--gray-100)]">
                  <tr>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      User
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Vendor Name
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Role
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Status
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Orders
                    </th>
                    <th className="text-left px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Joined
                    </th>
                    <th className="text-right px-4 py-3 text-sm font-semibold text-[var(--gray-700)]">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-[var(--gray-100)] hover:bg-white/60"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-[linear-gradient(165deg,#e0f2fe_0%,#ffe3f2_55%,#fff8eb_100%)] flex items-center justify-center text-[var(--foreground)] font-semibold">
                            {(user.name || user.email || "?")[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-[var(--foreground)]">
                              {user.name || "No name"}
                            </p>
                            <p className="text-sm text-[var(--gray-500)]">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--foreground)]">
                        {user.vendorName ? (
                          <span className="font-medium">{user.vendorName}</span>
                        ) : (
                          <span className="text-[var(--gray-400)]">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-black text-white"
                              : user.role === "vendor"
                              ? "bg-[var(--gray-900)]/10 text-[var(--gray-800)]"
                              : user.role === "coordinator"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-[var(--gray-100)] text-[var(--gray-700)]"
                          }`}
                        >
                          {getRoleLabel(user.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {user.emailVerified ? (
                          <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path
                                fillRule="evenodd"
                                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                clipRule="evenodd"
                              />
                            </svg>
                            Verified
                          </span>
                        ) : (
                          <span className="text-[var(--gray-400)] text-sm">
                            Unverified
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--gray-600)]">
                        {user.ordersCount || 0}
                      </td>
                      <td className="px-4 py-3 text-sm text-[var(--gray-500)]">
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!user.emailVerified && (
                          <button
                            onClick={() => handleVerifyEmail(user)}
                            disabled={verifyingId === user.id}
                            className="text-green-700 hover:text-green-800 text-sm font-semibold mr-3 disabled:opacity-50"
                          >
                            {verifyingId === user.id ? "Verifying..." : "Mark verified"}
                          </button>
                        )}
                        {user.role !== "admin" && (
                          <button
                            onClick={() => handleImpersonate(user)}
                            disabled={impersonating === user.id}
                            className="text-amber-700 hover:text-amber-800 text-sm font-semibold mr-3 disabled:opacity-50"
                          >
                            {impersonating === user.id ? "..." : "Impersonate"}
                          </button>
                        )}
                        <button
                          onClick={() => handleSendPasswordEmail(user)}
                          disabled={sendingPasswordEmail === user.id}
                          className="text-[var(--gray-700)] hover:text-black text-sm font-semibold mr-3 disabled:opacity-50"
                        >
                          {sendingPasswordEmail === user.id ? "Sending..." : "Send Password"}
                        </button>
                        <button
                          onClick={() => openEditModal(user)}
                          className="text-black hover:opacity-70 text-sm font-semibold mr-3"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => openDeleteModal(user)}
                          className="text-red-600 hover:text-red-700 text-sm font-semibold"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[var(--gray-100)]">
              {users.map((user) => (
                <div key={user.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 shrink-0 rounded-full bg-[linear-gradient(165deg,#e0f2fe_0%,#ffe3f2_55%,#fff8eb_100%)] flex items-center justify-center text-[var(--foreground)] font-semibold">
                        {(user.name || user.email || "?")[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--foreground)] truncate">
                          {user.name || "No name"}
                        </p>
                        <p className="text-sm text-[var(--gray-500)] break-all">
                          {user.email}
                        </p>
                        {user.vendorName && (
                          <p className="text-sm font-medium text-[var(--gray-700)] truncate mt-0.5">
                            {user.vendorName}
                          </p>
                        )}
                      </div>
                    </div>
                    <span
                      className={`inline-block shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        user.role === "admin"
                          ? "bg-black text-white"
                          : user.role === "vendor"
                          ? "bg-[var(--gray-900)]/10 text-[var(--gray-800)]"
                          : user.role === "coordinator"
                          ? "bg-sky-100 text-sky-800"
                          : "bg-[var(--gray-100)] text-[var(--gray-700)]"
                      }`}
                    >
                      {getRoleLabel(user.role)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-4 text-sm text-[var(--gray-500)]">
                    <span>{user.ordersCount || 0} orders</span>
                    <span>
                      {user.emailVerified ? (
                        <span className="text-green-600 font-medium">Verified</span>
                      ) : (
                        "Unverified"
                      )}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                    {!user.emailVerified && (
                      <button
                        onClick={() => handleVerifyEmail(user)}
                        disabled={verifyingId === user.id}
                        className="col-span-2 h-10 rounded-xl border border-green-200 bg-green-50 text-green-700 font-semibold disabled:opacity-50"
                      >
                        {verifyingId === user.id ? "Verifying..." : "Mark verified"}
                      </button>
                    )}
                    {user.role !== "admin" && (
                      <button
                        onClick={() => handleImpersonate(user)}
                        disabled={impersonating === user.id}
                        className="h-10 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 font-semibold disabled:opacity-50"
                      >
                        {impersonating === user.id ? "..." : "Impersonate"}
                      </button>
                    )}
                    <button
                      onClick={() => handleSendPasswordEmail(user)}
                      disabled={sendingPasswordEmail === user.id}
                      className="h-10 rounded-xl border border-[var(--gray-200)] bg-white text-[var(--gray-700)] font-semibold disabled:opacity-50"
                    >
                      {sendingPasswordEmail === user.id ? "Sending..." : "Password"}
                    </button>
                    <button
                      onClick={() => openEditModal(user)}
                      className="h-10 rounded-xl bg-[linear-gradient(180deg,#3a3a3a_0%,#111_100%)] text-white font-semibold"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => openDeleteModal(user)}
                      className="h-10 rounded-xl border border-red-200 bg-red-50 text-red-700 font-semibold"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--gray-100)] flex items-center justify-between">
            <p className="text-sm text-[var(--gray-500)]">
              Showing {users.length} of {pagination.total} users
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => fetchUsers(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="px-3 py-1.5 border border-[var(--gray-200)] rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white"
              >
                Previous
              </button>
              <span className="px-3 py-1.5 text-sm text-[var(--gray-600)]">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                onClick={() => fetchUsers(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="px-3 py-1.5 border border-[var(--gray-200)] rounded-xl text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-white"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="clay-card !rounded-[28px] w-full max-w-md bg-white overflow-hidden">
            <div className="p-6 border-b border-[var(--gray-100)]">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Edit User
              </h2>
            </div>
            <form onSubmit={handleSaveUser} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) =>
                    setEditForm({ ...editForm, name: e.target.value })
                  }
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Role
                </label>
                <select
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value })
                  }
                  className={fieldClass}
                >
                  <option value="customer">Customer</option>
                  <option value="vendor">Vendor</option>
                  <option value="coordinator">Event Organizer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className={`flex-1 ${secondaryBtnClass}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`flex-1 ${primaryBtnClass}`}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="clay-card !rounded-[28px] w-full max-w-md p-6 bg-white">
            <div className="text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-red-100 flex items-center justify-center mb-4">
                <svg
                  className="w-6 h-6 text-red-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-[var(--foreground)] mb-2">
                Delete User
              </h2>
              <p className="text-[var(--gray-500)] mb-6">
                Are you sure you want to delete{" "}
                <strong>{deletingUser.name || deletingUser.email}</strong>? This
                action cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={closeDeleteModal}
                  className={`flex-1 ${secondaryBtnClass}`}
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteUser}
                  disabled={deleting}
                  className="flex-1 clay-login-submit !h-11 !min-h-0 !rounded-[14px] text-[13px] font-bold disabled:opacity-50 !bg-[linear-gradient(180deg,#dc2626_0%,#b91c1c_55%,#991b1b_100%)]"
                >
                  {deleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="clay-card !rounded-[28px] w-full max-w-md max-h-[90vh] flex flex-col bg-white overflow-hidden">
            <div className="p-6 border-b border-[var(--gray-100)] flex-shrink-0">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Create New User
              </h2>
            </div>
            <form onSubmit={handleCreateUser} className="p-6 space-y-4 overflow-y-auto">
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Name
                </label>
                <input
                  type="text"
                  value={createForm.name}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, name: e.target.value })
                  }
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, email: e.target.value })
                  }
                  required
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createForm.sendPasswordEmail}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, sendPasswordEmail: e.target.checked })
                    }
                    className="w-4 h-4 rounded border-[var(--gray-300)] text-black focus:ring-black/20"
                  />
                  <span className="text-sm font-medium text-[var(--gray-700)]">
                    Send password setup email
                  </span>
                </label>
                <p className="text-xs text-[var(--gray-500)] mt-1 ml-6">
                  User will receive an email with a link to set their password
                </p>
              </div>
              {!createForm.sendPasswordEmail && (
                <div>
                  <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={createForm.password}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, password: e.target.value })
                    }
                    required
                    minLength={6}
                    className={fieldClass}
                  />
                  <p className="text-xs text-[var(--gray-500)] mt-1">
                    Minimum 6 characters
                  </p>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                  Role
                </label>
                <select
                  value={createForm.role}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, role: e.target.value })
                  }
                  className={fieldClass}
                >
                  <option value="customer">Customer</option>
                  <option value="vendor">Vendor</option>
                  <option value="coordinator">Event Organizer</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              {/* Vendor Profile Fields */}
              {createForm.role === "vendor" && (
                <div className="border-t border-[var(--gray-200)] pt-4 mt-4 space-y-4">
                  <p className="text-sm font-semibold text-[var(--gray-700)]">Vendor Profile</p>
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                      Business Name *
                    </label>
                    <input
                      type="text"
                      value={createForm.vendorProfile.name}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          vendorProfile: { ...createForm.vendorProfile, name: e.target.value }
                        })
                      }
                      required
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                      Description
                    </label>
                    <textarea
                      value={createForm.vendorProfile.description}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          vendorProfile: { ...createForm.vendorProfile, description: e.target.value }
                        })
                      }
                      rows={3}
                      className={`${fieldClass} resize-none`}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      value={createForm.vendorProfile.location}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          vendorProfile: { ...createForm.vendorProfile, location: e.target.value }
                        })
                      }
                      placeholder="City, State"
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                      Categories
                    </label>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {vendorCategories.map((category) => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => {
                            const normalizedCategory = normalizeVendorCategory(category);
                            const currentCategories = createForm.vendorProfile.categories || [];
                            const newCategories = currentCategories.includes(normalizedCategory)
                              ? currentCategories.filter((c) => c !== normalizedCategory)
                              : [...currentCategories, normalizedCategory];
                            setCreateForm({
                              ...createForm,
                              vendorProfile: { ...createForm.vendorProfile, categories: newCategories }
                            });
                          }}
                          className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                            (createForm.vendorProfile.categories || []).includes(category)
                              ? "bg-black text-white"
                              : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
                          }`}
                        >
                          {category}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[var(--gray-700)] mb-1">
                      Bookable Event Types
                    </label>
                    <p className="text-xs text-[var(--gray-500)] mb-2">Leave blank if open to any event type.</p>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {EVENT_TYPES.map((eventType) => (
                        <button
                          key={eventType.slug}
                          type="button"
                          onClick={() => {
                            const normalizedEventType = normalizeEventType(eventType.slug);
                            const currentEventTypes = createForm.vendorProfile.eventTypes || [];
                            const newEventTypes = currentEventTypes.includes(normalizedEventType)
                              ? currentEventTypes.filter((type) => type !== normalizedEventType)
                              : [...currentEventTypes, normalizedEventType];
                            setCreateForm({
                              ...createForm,
                              vendorProfile: { ...createForm.vendorProfile, eventTypes: newEventTypes }
                            });
                          }}
                          className={`px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${
                            (createForm.vendorProfile.eventTypes || []).includes(eventType.slug)
                              ? "bg-black text-white"
                              : "bg-[var(--gray-100)] text-[var(--gray-700)] hover:bg-[var(--gray-200)]"
                          }`}
                        >
                          {eventType.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className={`flex-1 ${secondaryBtnClass}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className={`flex-1 ${primaryBtnClass}`}
                >
                  {creating ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
