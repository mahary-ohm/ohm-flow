"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { View } from "./ohmflow-types";
import { canOpenView, parseRoute, pathForTicket, pathForView } from "../lib/routes";
import { WorkspaceViews } from "./ohmflow-workspace";
import { TicketDetailView } from "./ohmflow-ticket-detail";
import { AppShell } from "./ohmflow-shell";
import { api, dateShort, Empty, initials, labels, roleNames, Status } from "./ohmflow-ui";
import { LoginScreen } from "./ohmflow-login";
import { buildMetricCards, buildNavigation, pageTitles } from "./ohmflow-dashboard-config";
import { errorMessage } from "../lib/api";
import { useAuth } from "../hooks/use-auth";
import { useFeedback } from "../hooks/use-feedback";
import { useDashboard } from "../hooks/use-dashboard";
import { useTicketList } from "../hooks/use-ticket-list";
import { useTicketOptions } from "../hooks/use-ticket-options";
import { useTicketDetail } from "../hooks/use-ticket-detail";
import { useAgentOptions } from "../hooks/use-agent-options";
import { useCreateTicket } from "../hooks/use-create-ticket";

/**
 * Application à page unique dont l'écran et le ticket ouvert sont portés par l'adresse
 * (voir lib/routes.ts) : chaque ticket a un lien partageable, le rechargement et
 * le bouton Retour du navigateur fonctionnent.
 *
 * Rendue par le layout racine (et non par la page) : elle reste montée d'un écran à
 * l'autre, sans recharger l'utilisateur ni les données à chaque navigation.
 */
export function OhmFlowApp() {
  const auth = useAuth();
  const user = auth.user;
  const router = useRouter();
  const route = parseRoute(usePathname());
  const view: View = route?.view ?? "dashboard";
  const routeTicketId = route?.ticketId ?? null;
  const goTo = useCallback((next: View) => router.push(pathForView(next)), [router]);
  const [mobileNav, setMobileNav] = useState(false);

  const feedback = useFeedback();
  const { setError } = feedback;
  const dashboard = useDashboard(user?.id, setError);
  const list = useTicketList(user?.id, view, setError);
  const options = useTicketOptions();

  const { reload: reloadDashboard } = dashboard;
  const { reload: reloadList } = list;
  const refreshLists = useCallback(async () => {
    setError("");
    try {
      await Promise.all([reloadDashboard(), reloadList()]);
    } catch (e) {
      setError(errorMessage(e, "Impossible de charger les données"));
    }
  }, [reloadDashboard, reloadList, setError]);

  const ticket = useTicketDetail(feedback, options, refreshLists);
  const agents = useAgentOptions(user?.role === "ADMIN", ticket.detail?.id, ticket.detail?.cellId);
  const creation = useCreateTicket(feedback, async () => {
    goTo("tickets");
    await refreshLists();
  });

  // Adresse inconnue ou écran non autorisé pour ce rôle : retour à la vue d'ensemble.
  const routeAllowed = route !== null && (!user || canOpenView(route.view, user.role));
  useEffect(() => {
    if (user && !routeAllowed) router.replace(pathForView("dashboard"));
  }, [user, routeAllowed, router]);

  // Le ticket affiché suit l'adresse /tickets/<id> : ouverture au chargement ou à la navigation, fermeture sinon.
  const { openTicket, closeTicket } = ticket;
  const detailId = ticket.detail?.id;
  useEffect(() => {
    if (!user) return;
    if (routeTicketId) {
      if (routeTicketId !== detailId) void openTicket({ id: routeTicketId });
    } else if (detailId) {
      closeTicket();
    }
  }, [user, routeTicketId, detailId, openTicket, closeTicket]);

  // Les listes de choix (création et import) sont chargées à l'ouverture de la vue.
  const { load: loadOptions } = options;
  useEffect(() => {
    if (!user || (view !== "new" && view !== "import")) return;
    loadOptions().catch((e: unknown) =>
      setError(errorMessage(e, "Chargement des cellules, catégories et GRD impossible")),
    );
  }, [user, view, loadOptions, setError]);

  if (auth.loading)
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "#728078" }}>
        <div style={{ width: 220 }}>
          <div className="skeleton" />
          <div style={{ height: 8 }} />
          <div className="skeleton" style={{ width: "70%" }} />
        </div>
      </div>
    );
  if (!user)
    return (
      <LoginScreen
        error={auth.error}
        busy={auth.busy}
        loginForm={auth.loginForm}
        onLogin={auth.login}
        showPassword={auth.showPassword}
        setShowPassword={auth.setShowPassword}
      />
    );

  const navClick = (next: View) => {
    goTo(next);
    list.setPage(1);
    feedback.clear();
    setMobileNav(false);
  };
  const logout = async () => {
    await auth.logout();
    ticket.closeTicket();
    goTo("dashboard");
  };
  // Ouvrir un ticket = naviguer vers son adresse ; l'effet ci-dessus le charge.
  const openTicketLink = (target: { id: string }) => router.push(pathForTicket(target.id));

  // Seul le ticket désigné par l'adresse est affiché (évite d'afficher l'ancien pendant une navigation).
  const detail = routeTicketId && ticket.detail?.id === routeTicketId ? ticket.detail : null;
  // Pendant le chargement d'un ticket demandé par l'adresse, on n'affiche pas la liste en dessous.
  const ticketLoading = Boolean(routeTicketId && !detail && !feedback.error);
  const userName = `${user.firstName} ${user.lastName}`;
  const heading = detail ? detail.reference : pageTitles[view];

  return (
    <AppShell
      {...{ user, userName, view, detail, mobileNav, setMobileNav, logout, heading, navClick }}
      nav={buildNavigation(user.role, dashboard.metrics)}
    >
      <section className="workspace fade-in">
        {feedback.error && <div className="error-banner">{feedback.error}</div>}
        {feedback.success && <div className="success-banner">{feedback.success}</div>}
        {ticketLoading ? (
          <div style={{ maxWidth: 420 }}>
            <div className="skeleton" />
            <div style={{ height: 8 }} />
            <div className="skeleton" style={{ width: "70%" }} />
          </div>
        ) : (
        <WorkspaceViews
          api={api}
          user={user}
          view={view}
          detail={detail}
          metrics={dashboard.metrics}
          recent={dashboard.recent}
          tickets={list.tickets}
          shownTickets={list.tickets}
          total={list.total}
          page={list.page}
          setPage={list.setPage}
          search={list.search}
          setSearch={list.changeSearch}
          statusFilter={list.statusFilter}
          setStatusFilter={list.changeStatusFilter}
          dateRange={list.dateRange}
          setDateRange={list.changeDateRange}
          sorting={list.sorting}
          setSorting={list.changeSorting}
          navClick={navClick}
          openTicket={openTicketLink}
          ticketForm={creation.ticketForm}
          createTicket={creation.createTicket}
          busy={feedback.busy}
          ticketCategories={options.categories}
          ticketFiles={creation.files}
          setTicketFiles={creation.setFiles}
          ticketCells={options.cells}
          ticketGrds={options.grds}
          onTicketsImported={async () => {
            goTo("tickets");
            await refreshLists();
          }}
          userName={userName}
          metricCards={buildMetricCards(user.role, dashboard.metrics)}
          {...{ roleNames, initials, labels, Status, Empty }}
        />
        )}
        {detail && (
          <TicketDetailView
            user={user}
            detail={detail}
            goTo={goTo}
            busy={feedback.busy}
            ticketCanBeEdited={ticket.canEdit(user.id)}
            ticketEditMode={ticket.ticketEditMode}
            setTicketEditMode={ticket.setTicketEditMode}
            ticketEditOptionsLoading={options.loading}
            ticketEditForm={ticket.ticketEditForm}
            setTicketEditForm={ticket.setTicketEditForm}
            ticketCells={options.cells}
            ticketCategories={options.categories}
            ticketGrds={options.grds}
            saveTicketEdit={ticket.saveTicketEdit}
            beginTicketEdit={ticket.beginTicketEdit}
            claimTicket={ticket.claimTicket}
            changeStatus={ticket.changeStatus}
            comment={ticket.comment}
            setComment={ticket.setComment}
            addComment={ticket.addComment}
            agentsLoading={agents.loading}
            eligibleAgents={agents.eligibleAgents}
            agentsLoadError={agents.error}
            selectedAgent={ticket.selectedAgent}
            setSelectedAgent={ticket.setSelectedAgent}
            assignTicket={ticket.assignTicket}
            deleteTicket={ticket.deleteTicket}
            newFiles={ticket.newFiles}
            setNewFiles={ticket.setNewFiles}
            addAttachments={ticket.addAttachments}
            {...{ labels, Status, dateShort }}
          />
        )}
      </section>
    </AppShell>
  );
}
