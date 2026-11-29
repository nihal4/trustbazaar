import { AuctionsStaffController } from './http/auctions-staff.controller';
import { AuctionStaffService } from './services/auction-staff.service';
import { ShillDetector } from './services/shill-detector.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityModule } from '../identity/identity.module';
import { AUCTION_BLOCKS, ForwardedBlocks } from './adapters/blocks';
import { ForwardedDisputes, ForwardedPayoutLinks, RELISTING_DISPUTES, SHILL_PAYOUT_LINKS } from './adapters/links';
import { ForwardedProStatus, LISTING_PRO_STATUS } from './adapters/pro-status';
import { AUCTION_ORDERS, ForwardedAuctionOrders } from './adapters/orders';
import { ENTITIES } from './db/entities';
import { AuctionsController } from './http/auctions.controller';
import { SavedController } from './http/saved.controller';
import { SearchController } from './http/search.controller';
import { CategoriesController, ListingPhotosController, ListingsController, MyListingsController } from './http/listings.controller';
import { AuctionsJobs } from './jobs/auctions.jobs';
import { LISTINGS_DATA_EXPORT, AUCTION_QUERY, LISTINGS_COMMANDS, LISTINGS_PORT, LISTINGS_QUERIES } from './ports';
import { ListingCommandsService } from './services/listing-commands.service';
import { ListingReviewService } from './services/listing-review.service';
import { ListingsStaffController } from './http/listings-staff.controller';
import { ListingsQueriesService } from './services/listings-queries.service';
import { AuctionCloser } from './services/auction-closer.service';
import { BidService } from './services/bid.service';
import { ListingService } from './services/listing.service';
import { MediaPipeline } from './services/media';
import { ScreeningService } from './services/screening.service';
import { SavedService } from './services/saved.service';
import { SearchService } from './services/search.service';
import { SecondChanceService } from './services/second-chance.service';
import { StockService } from './services/stock.service';
import { FeaturedConsumers } from './services/featured.consumers';
import { ListingsClosure } from './services/closure.consumers';
import { ListingsDataExport } from './services/data-export';

// Unit 3 (docs/design/03_listings_auctions.pdf). Schemas: listings, auctions.
// Folder layout and rules: BUILDING.md section 3. This module exports only its ports (ports/),
// and imports other units only through their ports (DC-1; enforced by .eslintrc.js).
// Repositories (DC-2) are TypeORM's, injected with @InjectRepository(Entity) inside this unit only.
@Module({
  imports: [TypeOrmModule.forFeature(ENTITIES), IdentityModule],
  controllers: [
    AuctionsStaffController,
    CategoriesController,
    ListingsController,
    MyListingsController,
    ListingPhotosController,
    AuctionsController,
    SearchController,
    SavedController,
    ListingsStaffController,
  ],
  providers: [
    ListingsDataExport,
    { provide: LISTINGS_DATA_EXPORT, useExisting: ListingsDataExport },
    AuctionCloser,
    AuctionStaffService,
    AuctionsJobs,
    BidService,
    FeaturedConsumers,
    ListingsClosure,
    ListingService,
    ListingCommandsService,
    ListingReviewService,
    ListingsQueriesService,
    MediaPipeline,
    SavedService,
    ScreeningService,
    SearchService,
    SecondChanceService,
    ShillDetector,
    StockService,
    { provide: AUCTION_ORDERS, useClass: ForwardedAuctionOrders },
    { provide: AUCTION_BLOCKS, useClass: ForwardedBlocks },
    { provide: LISTING_PRO_STATUS, useClass: ForwardedProStatus },
    { provide: SHILL_PAYOUT_LINKS, useClass: ForwardedPayoutLinks },
    { provide: RELISTING_DISPUTES, useClass: ForwardedDisputes },
    { provide: LISTINGS_PORT, useExisting: StockService },
    { provide: AUCTION_QUERY, useExisting: BidService },
    { provide: LISTINGS_QUERIES, useExisting: ListingsQueriesService },
    { provide: LISTINGS_COMMANDS, useExisting: ListingCommandsService },
  ],
  exports: [LISTINGS_DATA_EXPORT, LISTINGS_PORT, AUCTION_QUERY, LISTINGS_QUERIES, LISTINGS_COMMANDS],
})
export class ListingsModule {}
