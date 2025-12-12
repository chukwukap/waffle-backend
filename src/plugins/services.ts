import fp from "fastify-plugin";
import { GameService } from "#services/game.service";
import { UserService } from "#services/user.service";
import { TicketService } from "#services/ticket.service";
import { AnswerService } from "#services/answer.service";
import { ChatService } from "#services/chat.service";
import { WaitlistService } from "#services/waitlist.service";
import { AdminService } from "#services/admin.service";
import { LeaderboardService } from "#services/leaderboard.service";
import { InviteService } from "#services/invite.service";
import { SettlementService } from "#services/settlement.service";

export default fp(async (fastify) => {
  const gameService = new GameService(fastify.prisma, fastify.redis);
  fastify.decorate("gameService", gameService);

  const userService = new UserService(fastify.prisma);
  fastify.decorate("userService", userService);

  const ticketService = new TicketService(fastify.prisma, fastify.redis);
  fastify.decorate("ticketService", ticketService);

  const answerService = new AnswerService(fastify.prisma, fastify.redis);
  fastify.decorate("answerService", answerService);

  const chatService = new ChatService(fastify.prisma);
  fastify.decorate("chatService", chatService);

  const waitlistService = new WaitlistService(fastify.prisma);
  fastify.decorate("waitlistService", waitlistService);

  const adminService = new AdminService(fastify.prisma);
  fastify.decorate("adminService", adminService);

  const leaderboardService = new LeaderboardService(fastify.prisma);
  fastify.decorate("leaderboardService", leaderboardService);

  const inviteService = new InviteService(fastify.prisma);
  fastify.decorate("inviteService", inviteService);

  const settlementService = new SettlementService(fastify.prisma);
  fastify.decorate("settlementService", settlementService);

  fastify.log.info("✅ Services registered");
});

declare module "fastify" {
  interface FastifyInstance {
    gameService: GameService;
    userService: UserService;
    ticketService: TicketService;
    answerService: AnswerService;
    chatService: ChatService;
    waitlistService: WaitlistService;
    adminService: AdminService;
    leaderboardService: LeaderboardService;
    inviteService: InviteService;
    settlementService: SettlementService;
  }
}
