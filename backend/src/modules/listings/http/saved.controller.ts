import { Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { RateLimit, SignedIn } from '../../../kernel/http/policies';
import { CurrentPrincipal, Principal } from '../../../kernel/http/principal';
import { Problem } from '../../../kernel/http/problems';
import { SavedService } from '../services/saved.service';

// The saved listings of a member (U10-29, FR-LST-14): private, so every route is the member's own and names no other member. A malformed listing id
// names no listing: not-found, as for an unknown one.
const userOf = (p: Principal) => {
  if (p.type !== 'user') throw new Problem('forbidden');
  return p.userId;
};
const Id = (name: string) => Param(name, new ParseUUIDPipe({ version: '4', exceptionFactory: () => new Problem('not-found') }));

class SavedQuery {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  cursor?: string;
}

@Controller('me/saved')
export class SavedController {
  constructor(private readonly saved: SavedService) {}

  /** The list, newest first, 20 a page, with how many are saved and the limit. */
  @SignedIn()
  @Get()
  list(@Query() q: SavedQuery, @CurrentPrincipal() p: Principal) {
    return this.saved.list(userOf(p), q.cursor);
  }

  /** Saves a listing; 204 also when it was saved already. 409 `saved-limit` when the list is full, 404 for a listing the member cannot see. */
  @SignedIn()
  @RateLimit('saved')
  @Put(':listingId')
  @HttpCode(204)
  async save(@Id('listingId') listingId: string, @CurrentPrincipal() p: Principal): Promise<void> {
    await this.saved.save(userOf(p), listingId);
  }

  /** Removes a listing from the list; 204 also when it was not there. */
  @SignedIn()
  @RateLimit('saved')
  @Delete(':listingId')
  @HttpCode(204)
  async remove(@Id('listingId') listingId: string, @CurrentPrincipal() p: Principal): Promise<void> {
    await this.saved.remove(userOf(p), listingId);
  }
}
