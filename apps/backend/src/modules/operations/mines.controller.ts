import { Controller, Get, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "../auth/auth.guard";
import { ManagementService, SessionUser } from "./management.service";
import { OperationsService } from "./operations.service";

@Controller("mines")
@UseGuards(AuthGuard)
export class MinesController {
  constructor(
    private readonly operations: OperationsService,
    private readonly management: ManagementService
  ) {}

  @Get()
  async list(@Req() request: { user: SessionUser }) {
    return this.operations.listMines(await this.management.scopeFor(request.user));
  }
}
