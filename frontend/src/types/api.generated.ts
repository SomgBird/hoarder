/**
 * Generated from the backend OpenAPI schema. Do not edit manually.
 * Regenerate with: npm run generate:types
 */
export interface paths {
    "/articles/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Articles */
        get: operations["list_articles_articles__get"];
        put?: never;
        /** Create Article */
        post: operations["create_article_articles__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/articles/{article_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Article */
        get: operations["get_article_articles__article_id__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update Article */
        patch: operations["update_article_articles__article_id__patch"];
        trace?: never;
    };
    "/backups/download/{token}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Download */
        get: operations["download_backups_download__token__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/export/{mode}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Export */
        post: operations["export_backups_export__mode__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/last": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Last Restore */
        get: operations["last_restore_backups_last_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Preview */
        post: operations["preview_backups_preview_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/preview/{token}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Cancel */
        delete: operations["cancel_backups_preview__token__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restore */
        post: operations["restore_backups_restore_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/backups/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Restore Status */
        post: operations["restore_status_backups_status_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/custom-pages/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Pages */
        get: operations["list_pages_custom_pages__get"];
        put?: never;
        /** Create Page */
        post: operations["create_page_custom_pages__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/custom-pages/{page_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Page */
        get: operations["get_page_custom_pages__page_id__get"];
        /** Update Page */
        put: operations["update_page_custom_pages__page_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/franchise-pages/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Franchise Pages */
        get: operations["list_franchise_pages_franchise_pages__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/franchise-pages/{franchise_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Franchise Page */
        get: operations["get_franchise_page_franchise_pages__franchise_id__get"];
        /** Save Franchise Page */
        put: operations["save_franchise_page_franchise_pages__franchise_id__put"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Item */
        post: operations["create_item_items__post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Item */
        get: operations["get_item_items__item_id__get"];
        put?: never;
        post?: never;
        /** Delete Item */
        delete: operations["delete_item_items__item_id__delete"];
        options?: never;
        head?: never;
        /** Update Item */
        patch: operations["update_item_items__item_id__patch"];
        trace?: never;
    };
    "/items/{item_id}/copies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create Copy */
        post: operations["create_copy_items__item_id__copies_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}/copies/{copy_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Update Copy */
        put: operations["update_copy_items__item_id__copies__copy_id__put"];
        post?: never;
        /** Delete Copy */
        delete: operations["delete_copy_items__item_id__copies__copy_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}/copies/with-photos": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Save Copy With Photos */
        post: operations["save_copy_with_photos_items__item_id__copies_with_photos_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}/cover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload Cover */
        post: operations["upload_cover_items__item_id__cover_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}/icon": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Upload Icon */
        post: operations["upload_icon_items__item_id__icon_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/{item_id}/icon/from-cover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate Icon From Cover */
        post: operations["generate_icon_from_cover_items__item_id__icon_from_cover_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/items/itemlist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Item List */
        get: operations["item_list_items_itemlist_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/media/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Media */
        get: operations["list_media_media__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/author-roles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_author_roles_get"];
        put?: never;
        /** Create Author Roles */
        post: operations["create_author_roles_reference_author_roles_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/authors": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Authors */
        get: operations["authors_reference_authors_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/barcode-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_barcode_types_get"];
        put?: never;
        /** Create Barcode Types */
        post: operations["create_barcode_types_reference_barcode_types_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/companies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Companies */
        get: operations["companies_reference_companies_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/company-roles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_company_roles_get"];
        put?: never;
        /** Create Company Roles */
        post: operations["create_company_roles_reference_company_roles_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/condition-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_condition_types_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/formats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Formats */
        get: operations["formats_reference_formats_get"];
        put?: never;
        /** Create Formats */
        post: operations["create_formats_reference_formats_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/franchises": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_franchises_get"];
        put?: never;
        /** Create Franchises */
        post: operations["create_franchises_reference_franchises_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/game-platforms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_game_platforms_get"];
        put?: never;
        /** Create Game Platforms */
        post: operations["create_game_platforms_reference_game_platforms_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/genres": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Genres */
        get: operations["genres_reference_genres_get"];
        put?: never;
        /** Create Genres */
        post: operations["create_genres_reference_genres_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/item-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Item Types
         * @description Item types with the formats and genres that apply to each.
         */
        get: operations["item_types_reference_item_types_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/journals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_journals_get"];
        put?: never;
        /** Create Journals */
        post: operations["create_journals_reference_journals_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/languages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_languages_get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/scales": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_scales_get"];
        put?: never;
        /** Create Scales */
        post: operations["create_scales_reference_scales_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/reference/tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Handler */
        get: operations["handler_reference_tags_get"];
        put?: never;
        /** Create Tags */
        post: operations["create_tags_reference_tags_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wanted/": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Wanted */
        get: operations["list_wanted_wanted__get"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wanted/{item_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Add Wanted */
        put: operations["add_wanted_wanted__item_id__put"];
        post?: never;
        /** Remove Wanted */
        delete: operations["remove_wanted_wanted__item_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wanted/{item_id}/searches/{search_id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get Search */
        get: operations["get_search_wanted__item_id__searches__search_id__get"];
        /** Save Search */
        put: operations["save_search_wanted__item_id__searches__search_id__put"];
        post?: never;
        /** Remove Search */
        delete: operations["remove_search_wanted__item_id__searches__search_id__delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wanted/{item_id}/searches/{search_id}/check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mark Checked */
        post: operations["mark_checked_wanted__item_id__searches__search_id__check_post"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** ArticleCreate */
        ArticleCreate: {
            /** Blocks */
            blocks: (components["schemas"]["TextBlockCreate"] | components["schemas"]["ItemLinkCreate"] | components["schemas"]["GalleryBlockCreate"])[];
            /**
             * Request Id
             * Format: uuid
             */
            request_id?: string;
            /** Title */
            title: string;
        };
        /** ArticleRead */
        ArticleRead: {
            /** Blocks */
            blocks: (components["schemas"]["TextBlockRead"] | components["schemas"]["ItemLinkRead"] | components["schemas"]["GalleryBlockRead"])[];
            /** Id */
            id: number;
            /** Title */
            title: string;
        };
        /** ArticleSummary */
        ArticleSummary: {
            /** Id */
            id: number;
            /** Title */
            title: string;
        };
        /** ArticleUpdate */
        ArticleUpdate: {
            /**
             * Gallery
             * @description Omit to keep the saved gallery, or send an empty list to remove it.
             */
            gallery?: components["schemas"]["GalleryEntryWrite"][];
            /**
             * Item Id
             * @description Omit to keep the link, null to remove it.
             */
            item_id?: number | null;
            /** Text */
            text?: string;
            /** Title */
            title?: string;
        };
        /** AuthorCreditCreate */
        AuthorCreditCreate: {
            /** Author Id */
            author_id?: number | null;
            /** Author Name */
            author_name?: string | null;
            /** Comments */
            comments?: string | null;
            /** Involvement Date */
            involvement_date?: string | null;
            /** Role Name */
            role_name: string;
        } & ({
            author_id: number;
            author_name?: null;
        } | {
            author_id?: null;
            author_name: string;
        });
        /** AuthorCreditRead */
        AuthorCreditRead: {
            author: components["schemas"]["AuthorRead"];
            /** Comments */
            comments: string | null;
            /** Involvement Date */
            involvement_date: string | null;
            role: components["schemas"]["AuthorRoleRead"];
        };
        /** AuthorRead */
        AuthorRead: {
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** AuthorRoleRead */
        AuthorRoleRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** BarcodeCreate */
        BarcodeCreate: {
            /** Barcode Type Id */
            barcode_type_id?: number | null;
            /** Code */
            code: string;
        };
        /** BarcodeRead */
        BarcodeRead: {
            barcode_type: components["schemas"]["BarcodeTypeRead"] | null;
            /** Code */
            code: string;
            /** Id */
            id: number;
        };
        /** BarcodeTypeRead */
        BarcodeTypeRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** BoardGameDetailsCreate */
        BoardGameDetailsCreate: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "board_game";
        };
        /** BoardGameDetailsRead */
        BoardGameDetailsRead: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "board_game";
        };
        /** Body_save_copy_with_photos_items__item_id__copies_with_photos_post */
        Body_save_copy_with_photos_items__item_id__copies_with_photos_post: {
            /** Draft */
            draft: string;
            /**
             * Files
             * @default []
             */
            files?: string[];
        };
        /** Body_upload_cover_items__item_id__cover_post */
        Body_upload_cover_items__item_id__cover_post: {
            /** File */
            file: string;
        };
        /** Body_upload_icon_items__item_id__icon_post */
        Body_upload_icon_items__item_id__icon_post: {
            /** File */
            file: string;
        };
        /** BookDetailsCreate */
        BookDetailsCreate: {
            /** Page Count */
            page_count?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "book";
        };
        /** BookDetailsRead */
        BookDetailsRead: {
            /** Page Count */
            page_count: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "book";
        };
        /** CompanyCreditCreate */
        CompanyCreditCreate: {
            /** Comments */
            comments?: string | null;
            /** Company Id */
            company_id?: number | null;
            /** Company Name */
            company_name?: string | null;
            /** Involvement Date */
            involvement_date?: string | null;
            /** Role Name */
            role_name: string;
        } & ({
            company_id: number;
            company_name?: null;
        } | {
            company_id?: null;
            company_name: string;
        });
        /** CompanyCreditRead */
        CompanyCreditRead: {
            /** Comments */
            comments: string | null;
            company: components["schemas"]["CompanyRead"];
            /** Involvement Date */
            involvement_date: string | null;
            role: components["schemas"]["CompanyRoleRead"];
        };
        /** CompanyRead */
        CompanyRead: {
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** CompanyRoleRead */
        CompanyRoleRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** ComponentRead */
        ComponentRead: {
            expected_cartridge: components["schemas"]["ExpectedCartridge"] | null;
            expected_disc: components["schemas"]["ExpectedDisc"] | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Medium */
            medium: string | null;
            /**
             * Optional
             * @default false
             */
            optional: boolean;
            /** Printed Codes */
            printed_codes: string[];
            /** Quantity */
            quantity: number | null;
            /** Role */
            role: string | null;
            /** Source Id */
            source_id: string | null;
        };
        /** ComponentWrite */
        ComponentWrite: {
            expected_cartridge?: components["schemas"]["ExpectedCartridge"] | null;
            expected_disc?: components["schemas"]["ExpectedDisc"] | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Kind */
            kind: string;
            /** Label */
            label: string;
            /** Medium */
            medium?: string | null;
            /**
             * Optional
             * @default false
             */
            optional?: boolean;
            /** Printed Code */
            printed_code?: string | null;
            /** Quantity */
            quantity?: number | null;
            /** Role */
            role?: string | null;
            /** Source Id */
            source_id?: string | null;
        };
        /** ConditionRead */
        ConditionRead: {
            condition_type: components["schemas"]["ConditionTypeRead"] | null;
            /** Notes */
            notes: string | null;
        };
        /** ConditionTypeRead */
        ConditionTypeRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** Confirmation */
        Confirmation: {
            /** Acknowledge */
            acknowledge: boolean;
            /** Token */
            token: string;
        };
        /** CopyPhotoChange */
        CopyPhotoChange: {
            /** Description */
            description?: string | null;
            /** File Path */
            file_path: string;
            /** Id */
            id: number;
            /**
             * Remove
             * @default false
             */
            remove?: boolean;
        };
        /** CopyPhotoRead */
        CopyPhotoRead: {
            /** Description */
            description: string | null;
            /** File Path */
            file_path: string;
            /** Id */
            id: number;
            /** Inventory Id */
            inventory_id: string | null;
            /** Name */
            name: string | null;
        };
        /** CopyWithPhotosWrite */
        CopyWithPhotosWrite: {
            /** Changes */
            changes?: components["schemas"]["CopyPhotoChange"][];
            /** Completeness */
            completeness?: ("complete" | "incomplete") | null;
            /** Condition Notes */
            condition_notes?: string | null;
            /** Condition Type Id */
            condition_type_id?: number | null;
            /** Copy Id */
            copy_id?: number | null;
            /** Descriptions */
            descriptions?: (string | null)[];
            digital_entitlement?: components["schemas"]["DigitalEntitlement"] | null;
            digital_evidence?: components["schemas"]["DigitalCopyEvidence"] | null;
            firmware_resolution?: components["schemas"]["FirmwareResolution"] | null;
            /** Installed Firmware */
            installed_firmware?: string | null;
            /** Inventory */
            inventory?: components["schemas"]["InventoryWrite"][];
            /** Notes */
            notes?: string | null;
            /** Photo Inventory Ids */
            photo_inventory_ids?: (string | null)[] | null;
            /**
             * Request Id
             * Format: uuid
             */
            request_id: string;
            /** Service Events */
            service_events?: components["schemas"]["ServiceEventWrite"][];
            /** Test Events */
            test_events?: components["schemas"]["TestEventWrite"][];
            /** Unit Serial */
            unit_serial?: string | null;
        };
        /** CustomGalleryBlock */
        CustomGalleryBlock: {
            /** Entries */
            entries: components["schemas"]["GalleryEntryWrite"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "gallery";
        };
        /** CustomGalleryBlockRead */
        CustomGalleryBlockRead: {
            /** Entries */
            entries: components["schemas"]["GalleryEntryRead"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "gallery";
        };
        /** CustomPageCreate */
        CustomPageCreate: {
            /** Blocks */
            blocks: (components["schemas"]["CustomTextBlock"] | components["schemas"]["CustomGalleryBlock"] | components["schemas"]["PageLinkBlock"])[];
            /**
             * Request Id
             * Format: uuid
             */
            request_id?: string;
            /** Title */
            title: string;
        };
        /** CustomPageRead */
        CustomPageRead: {
            /** Blocks */
            blocks: (components["schemas"]["CustomTextBlockRead"] | components["schemas"]["CustomGalleryBlockRead"] | components["schemas"]["PageLinkBlockRead"])[];
            /** Id */
            id: number;
            /** Title */
            title: string;
        };
        /** CustomPageSummary */
        CustomPageSummary: {
            /** Id */
            id: number;
            /** Title */
            title: string;
        };
        /** CustomPageWrite */
        CustomPageWrite: {
            /** Blocks */
            blocks: (components["schemas"]["CustomTextBlock"] | components["schemas"]["CustomGalleryBlock"] | components["schemas"]["PageLinkBlock"])[];
            /** Title */
            title: string;
        };
        /** CustomTextBlock */
        CustomTextBlock: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** CustomTextBlockRead */
        CustomTextBlockRead: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** DatedServiceFacts */
        DatedServiceFacts: {
            /** Event Date */
            event_date: string;
            /** History */
            history?: string | null;
            /** Next Check */
            next_check?: string | null;
            /** Notes */
            notes?: string | null;
            /** Pre Service Condition */
            pre_service_condition?: string | null;
            /** Replacement */
            replacement?: string | null;
            /** Results */
            results?: string | null;
            /** Symptom */
            symptom?: string | null;
            /** Work */
            work: string;
        };
        /** DatedTestFacts */
        DatedTestFacts: {
            /** Event Date */
            event_date: string;
            /** Function */
            function: string;
            /** Model */
            model?: string | null;
            /** Next Check */
            next_check?: string | null;
            /** Notes */
            notes?: string | null;
            /**
             * Result
             * @enum {string}
             */
            result: "pass" | "fail" | "intermittent" | "untested";
            /** Setup */
            setup?: string | null;
            /** Symptom */
            symptom?: string | null;
        };
        /** DigitalCopyAcquisition */
        DigitalCopyAcquisition: {
            /** Date */
            date?: string | null;
        };
        /** DigitalCopyBuild */
        DigitalCopyBuild: {
            /** Installed Version */
            installed_version?: string | null;
            /** Update Version */
            update_version?: string | null;
        };
        /** DigitalCopyEvidence */
        DigitalCopyEvidence: {
            acquisition?: components["schemas"]["DigitalCopyAcquisition"] | null;
            file_report?: components["schemas"]["DigitalCopyFileReport"] | null;
            game_build?: components["schemas"]["DigitalCopyBuild"] | null;
        };
        /** DigitalCopyFileReport */
        DigitalCopyFileReport: {
            /** Checks */
            checks?: string | null;
            /** Digest */
            digest?: string | null;
            /** Digest Scheme */
            digest_scheme?: string | null;
        };
        /** DigitalEntitlement */
        DigitalEntitlement: {
            /** Access Start */
            access_start?: string | null;
            /** Expiry */
            expiry?: string | null;
            /** License */
            license?: string | null;
            /** Redemption */
            redemption?: ("redeemed" | "unredeemed" | "not_applicable") | null;
        };
        /** DigitalRelease */
        DigitalRelease: {
            /** Access Model */
            access_model?: string | null;
            /** Architecture */
            architecture?: string | null;
            /** Build */
            build?: string | null;
            /** Container */
            container?: string | null;
            /** Delivery */
            delivery?: string | null;
            /** Download Size */
            download_size?: string | null;
            /** File Bytes */
            file_bytes?: number | null;
            /** Network */
            network?: string | null;
            /** Offline */
            offline?: string | null;
            /** Os */
            os?: string | null;
            /** Package Id */
            package_id?: string | null;
            /** Product Id */
            product_id?: string | null;
            /** Provider */
            provider?: string | null;
            /** Release Type */
            release_type?: ("base_game" | "dlc" | "bundle") | null;
            /** Requirements */
            requirements?: string | null;
            /** Runtime */
            runtime?: string | null;
            /** Version */
            version?: string | null;
        };
        /** DiscRingMark */
        DiscRingMark: {
            /**
             * Kind
             * @enum {string}
             */
            kind: "matrix" | "mastering" | "mould";
            /** Location */
            location?: string | null;
            /** Value */
            value: string;
        };
        /** Download */
        Download: {
            /** Filename */
            filename: string;
            /** Token */
            token: string;
        };
        /** EditionRead */
        EditionRead: {
            /** Edition Label */
            edition_label: string | null;
            /** Packaging */
            packaging: string | null;
            /** Printing */
            printing: string | null;
            /** Release Label */
            release_label: string | null;
            /** Release Precision */
            release_precision: ("year" | "month" | "day" | "label") | null;
            /** Series */
            series: string | null;
            /** Source Id */
            source_id: string | null;
            /** Variant */
            variant: string | null;
            /** Volume Label */
            volume_label: string | null;
        };
        /** EditionWrite */
        EditionWrite: {
            /** Edition Label */
            edition_label?: string | null;
            /** Packaging */
            packaging?: string | null;
            /** Printing */
            printing?: string | null;
            /** Release Label */
            release_label?: string | null;
            /** Release Precision */
            release_precision?: ("year" | "month" | "day" | "label") | null;
            /** Series */
            series?: string | null;
            /** Source Id */
            source_id?: string | null;
            /** Variant */
            variant?: string | null;
            /** Volume Label */
            volume_label?: string | null;
        };
        /** ExpectedCartridge */
        ExpectedCartridge: {
            /** Family */
            family?: string | null;
            /** Link Mode */
            link_mode?: string | null;
            /** Memory Type */
            memory_type?: string | null;
            /** Pcb Revision */
            pcb_revision?: string | null;
            /** Printed Revision */
            printed_revision?: string | null;
            /** Rtc */
            rtc?: boolean | null;
            /** Sensors */
            sensors?: string | null;
            /** Territory */
            territory?: string | null;
        };
        /** ExpectedDisc */
        ExpectedDisc: {
            /** Catalog Id */
            catalog_id?: string | null;
            /** Extra Download */
            extra_download?: boolean | null;
            /** Family */
            family?: string | null;
            /** Original Version */
            original_version?: string | null;
            /** Region */
            region?: string | null;
            /** Required Accessories */
            required_accessories?: string | null;
        };
        /** FigurineDetailsCreate */
        FigurineDetailsCreate: {
            /** Scale Id */
            scale_id?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "figurine";
        };
        /** FigurineDetailsRead */
        FigurineDetailsRead: {
            scale: components["schemas"]["ScaleRead"] | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "figurine";
        };
        /** FilmDetailsCreate */
        FilmDetailsCreate: {
            /**
             * Length
             * @description minutes
             */
            length?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "film";
        };
        /** FilmDetailsRead */
        FilmDetailsRead: {
            /** Length */
            length: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "film";
        };
        /** FirmwareEvidence */
        FirmwareEvidence: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
            /**
             * Status
             * @enum {string}
             */
            status: "accepted" | "disputed" | "superseded";
            /** Value */
            value: string;
        };
        /** FirmwareObservation */
        FirmwareObservation: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
            /** Value */
            value: string;
        };
        /** FirmwareResolution */
        FirmwareResolution: {
            /** Chosen */
            chosen: string;
            /** Reviewed */
            reviewed: components["schemas"]["FirmwareObservation"][];
        };
        /** FormatRead */
        FormatRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Short Name */
            short_name: string | null;
        };
        /** FranchiseMemberRead */
        FranchiseMemberRead: {
            /** Id */
            id: number;
            /** Item Type */
            item_type: string;
            /** Title */
            title: string;
        };
        /** FranchisePageRead */
        FranchisePageRead: {
            /** Id */
            id: number;
            /** Introduction */
            introduction: string | null;
            /** Members */
            members: components["schemas"]["FranchiseMemberRead"][];
            /** Title */
            title: string;
        };
        /** FranchisePageSummary */
        FranchisePageSummary: {
            /** Id */
            id: number;
            /** Title */
            title: string;
        };
        /** FranchisePageWrite */
        FranchisePageWrite: {
            /** Introduction */
            introduction: string;
        };
        /** FranchiseRead */
        FranchiseRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Parent Franchise Id */
            parent_franchise_id: number | null;
        };
        /** GalleryBlockCreate */
        GalleryBlockCreate: {
            /** Entries */
            entries: components["schemas"]["GalleryEntryWrite"][];
            /**
             * Kind
             * @constant
             */
            kind: "gallery";
        };
        /** GalleryBlockRead */
        GalleryBlockRead: {
            /** Entries */
            entries: components["schemas"]["GalleryEntryRead"][];
            /** Id */
            id: number;
            /**
             * Kind
             * @constant
             */
            kind: "gallery";
        };
        /** GalleryEntryRead */
        GalleryEntryRead: {
            /** Caption */
            caption: string;
            /** Path */
            path: string;
        };
        /** GalleryEntryWrite */
        GalleryEntryWrite: {
            /**
             * Caption
             * @default
             */
            caption?: string;
            /**
             * Path
             * @description The path of an existing image returned by GET /media/.
             */
            path: string;
        };
        /** GameDetailsCreate */
        GameDetailsCreate: {
            /** Game Platform Id */
            game_platform_id?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "game";
        };
        /** GameDetailsRead */
        GameDetailsRead: {
            game_platform: components["schemas"]["GamePlatformRead"] | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "game";
        };
        /** GamePlatformRead */
        GamePlatformRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Short Name */
            short_name: string | null;
        };
        /** GbaHeader */
        GbaHeader: {
            /** Game Code */
            game_code?: string | null;
            /** Revision */
            revision?: number | null;
        };
        /** GenreRead */
        GenreRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
            /** Parent Genre Id */
            parent_genre_id: number | null;
        };
        /** HardwareDetailsCreate */
        HardwareDetailsCreate: {
            /** Color */
            color?: string | null;
            /** Family */
            family?: string | null;
            /** Kind */
            kind: string;
            /** Model */
            model?: string | null;
            /** Revision */
            revision?: string | null;
            /** Source Id */
            source_id?: string | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "hardware";
        };
        /** HardwareDetailsRead */
        HardwareDetailsRead: {
            /** Color */
            color: string | null;
            /** Family */
            family: string | null;
            /** Kind */
            kind: string;
            /** Model */
            model: string | null;
            /** Revision */
            revision: string | null;
            /** Source Id */
            source_id: string | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "hardware";
        };
        /** HardwareDetailsUpdate */
        HardwareDetailsUpdate: {
            /** Color */
            color?: string | null;
            /** Family */
            family?: string | null;
            /** Kind */
            kind?: string;
            /** Model */
            model?: string | null;
            /** Revision */
            revision?: string | null;
            /** Source Id */
            source_id?: string | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "hardware";
        };
        /** HTTPValidationError */
        HTTPValidationError: {
            /** Detail */
            detail?: components["schemas"]["ValidationError"][];
        };
        /** InventoryRead */
        InventoryRead: {
            /** Battery Markings */
            battery_markings: string[];
            /** Case Stamps */
            case_stamps: string[];
            /** Component Id */
            component_id: string | null;
            /** Extra Label */
            extra_label: string | null;
            /** Flash Markings */
            flash_markings: string[];
            /** Gba Headers */
            gba_headers: components["schemas"]["GbaHeader"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Label Product Codes */
            label_product_codes: string[];
            /** Notes */
            notes: string | null;
            observed_disc: components["schemas"]["ObservedDisc"] | null;
            /** Panel Positions */
            panel_positions: string[];
            /** Pcb Revisions */
            pcb_revisions: string[];
            /** Quantity Seen */
            quantity_seen: number | null;
            /** Rom Markings */
            rom_markings: string[];
            /** Rtc Markings */
            rtc_markings: string[];
            /** Save Memory Reports */
            save_memory_reports: components["schemas"]["SaveMemoryReportRead"][];
            /** Source Id */
            source_id: string | null;
            /**
             * State
             * @enum {string}
             */
            state: "unknown" | "present" | "missing" | "partial" | "substituted" | "extra";
        };
        /** InventoryWrite */
        InventoryWrite: {
            /** Battery Marking */
            battery_marking?: string | null;
            /** Case Stamp */
            case_stamp?: string | null;
            /** Component Id */
            component_id?: string | null;
            /** Extra Label */
            extra_label?: string | null;
            /** Flash Marking */
            flash_marking?: string | null;
            gba_header?: components["schemas"]["GbaHeader"] | null;
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Label Product Code */
            label_product_code?: string | null;
            /** Notes */
            notes?: string | null;
            observed_disc?: components["schemas"]["ObservedDisc"] | null;
            /** Panel Position */
            panel_position?: string | null;
            /** Pcb Revision */
            pcb_revision?: string | null;
            /** Quantity Seen */
            quantity_seen?: number | null;
            /** Rom Marking */
            rom_marking?: string | null;
            /** Rtc Marking */
            rtc_marking?: string | null;
            save_memory_report?: components["schemas"]["SaveMemoryReportWrite"] | null;
            /** Source Id */
            source_id?: string | null;
            /**
             * State
             * @enum {string}
             */
            state: "unknown" | "present" | "missing" | "partial" | "substituted" | "extra";
        };
        /** ItemCreate */
        ItemCreate: {
            /**
             * Additional Editions
             * @default []
             */
            additional_editions?: components["schemas"]["ItemEditionWrite"][];
            /**
             * Author Credits
             * @default []
             */
            author_credits?: components["schemas"]["AuthorCreditCreate"][];
            /**
             * Barcodes
             * @default []
             */
            barcodes?: components["schemas"]["BarcodeCreate"][];
            /**
             * Company Credits
             * @default []
             */
            company_credits?: components["schemas"]["CompanyCreditCreate"][];
            /**
             * Components
             * @default []
             */
            components?: components["schemas"]["ComponentWrite"][];
            /** Cover Image Path */
            cover_image_path?: string | null;
            /** Description */
            description?: string | null;
            /** Details */
            details: components["schemas"]["BookDetailsCreate"] | components["schemas"]["GameDetailsCreate"] | components["schemas"]["FilmDetailsCreate"] | components["schemas"]["BoardGameDetailsCreate"] | components["schemas"]["JournalIssueDetailsCreate"] | components["schemas"]["FigurineDetailsCreate"] | components["schemas"]["MiniatureDetailsCreate"] | components["schemas"]["LegoSetDetailsCreate"] | components["schemas"]["HardwareDetailsCreate"];
            digital_release?: components["schemas"]["DigitalRelease"] | null;
            edition?: components["schemas"]["EditionWrite"] | null;
            /** Format Id */
            format_id?: number | null;
            /**
             * Franchise Ids
             * @default []
             */
            franchise_ids?: number[];
            /**
             * Genre Ids
             * @default []
             */
            genre_ids?: number[];
            /** Icon Image Path */
            icon_image_path?: string | null;
            /** Is Owned */
            is_owned?: boolean | null;
            /**
             * Languages
             * @default []
             */
            languages?: components["schemas"]["ItemLanguageCreate"][];
            page_layout?: components["schemas"]["ItemLayoutWrite"] | null;
            /**
             * Platform Support
             * @default []
             */
            platform_support?: components["schemas"]["PlatformSupportWrite"][];
            /** Release Date */
            release_date?: string | null;
            /** Selected Language Code */
            selected_language_code?: string | null;
            /**
             * Tags
             * @description tag names; created if missing
             * @default []
             */
            tags?: string[];
            /** Titles */
            titles: components["schemas"]["TitleCreate"][];
        };
        /** ItemEditionRead */
        ItemEditionRead: {
            /** Barcodes */
            barcodes: components["schemas"]["BarcodeRead"][];
            /** Components */
            components: components["schemas"]["ComponentRead"][];
            /** Details */
            details: components["schemas"]["BookDetailsRead"] | components["schemas"]["GameDetailsRead"] | components["schemas"]["FilmDetailsRead"] | components["schemas"]["BoardGameDetailsRead"] | components["schemas"]["JournalIssueDetailsRead"] | components["schemas"]["FigurineDetailsRead"] | components["schemas"]["MiniatureDetailsRead"] | components["schemas"]["LegoSetDetailsRead"] | components["schemas"]["HardwareDetailsRead"];
            digital_release: components["schemas"]["DigitalRelease"] | null;
            edition: components["schemas"]["EditionRead"] | null;
            format: components["schemas"]["FormatRead"] | null;
            /** Id */
            id: number;
            /**
             * Key
             * Format: uuid
             */
            key: string;
            /** Languages */
            languages: components["schemas"]["ItemLanguageRead"][];
            /** Owned Copies */
            owned_copies: components["schemas"]["OwnedCopyRead"][];
            /** Platform Support */
            platform_support: components["schemas"]["PlatformSupportRead"][];
            /** Release Date */
            release_date: string | null;
        };
        /** ItemEditionWrite */
        ItemEditionWrite: {
            /**
             * Barcodes
             * @default []
             */
            barcodes?: components["schemas"]["BarcodeCreate"][];
            /**
             * Components
             * @default []
             */
            components?: components["schemas"]["ComponentWrite"][];
            /** Details */
            details?: components["schemas"]["BookDetailsCreate"] | components["schemas"]["GameDetailsCreate"] | components["schemas"]["FilmDetailsCreate"] | components["schemas"]["BoardGameDetailsCreate"] | components["schemas"]["JournalIssueDetailsCreate"] | components["schemas"]["FigurineDetailsCreate"] | components["schemas"]["MiniatureDetailsCreate"] | components["schemas"]["LegoSetDetailsCreate"] | components["schemas"]["HardwareDetailsUpdate"];
            digital_release?: components["schemas"]["DigitalRelease"] | null;
            edition?: components["schemas"]["EditionWrite"] | null;
            /** Format Id */
            format_id?: number | null;
            /**
             * Key
             * Format: uuid
             */
            key: string;
            /**
             * Languages
             * @default []
             */
            languages?: components["schemas"]["ItemLanguageCreate"][];
            /**
             * Platform Support
             * @default []
             */
            platform_support?: components["schemas"]["PlatformSupportWrite"][];
            /** Release Date */
            release_date?: string | null;
        };
        /** ItemLanguageCreate */
        ItemLanguageCreate: {
            /** Language Code */
            language_code: string;
            /** Text */
            text?: boolean | null;
            /** Ui */
            ui?: boolean | null;
            /** Voice */
            voice?: boolean | null;
        };
        /** ItemLanguageRead */
        ItemLanguageRead: {
            language: components["schemas"]["LanguageRead"];
            /** Text */
            text: boolean | null;
            /** Ui */
            ui: boolean | null;
            /** Voice */
            voice: boolean | null;
        };
        /** ItemLayoutRead */
        ItemLayoutRead: {
            /** Blocks */
            blocks: (components["schemas"]["SectionBlockRead"] | components["schemas"]["LayoutTextBlockRead"] | components["schemas"]["LayoutGalleryBlockRead"] | components["schemas"]["LayoutLinkBlockRead"])[];
            /**
             * Theme
             * @enum {string}
             */
            theme: "classic" | "paper" | "midnight";
        };
        /** ItemLayoutWrite */
        ItemLayoutWrite: {
            /** Blocks */
            blocks: (components["schemas"]["SectionBlock"] | components["schemas"]["LayoutTextBlock"] | components["schemas"]["LayoutGalleryBlock"] | components["schemas"]["LayoutLinkBlock"])[];
            /**
             * Theme
             * @default classic
             * @enum {string}
             */
            theme?: "classic" | "paper" | "midnight";
        };
        /** ItemLinkCreate */
        ItemLinkCreate: {
            /** Item Id */
            item_id: number;
            /**
             * Kind
             * @constant
             */
            kind: "item-link";
        };
        /** ItemLinkRead */
        ItemLinkRead: {
            /** Id */
            id: number;
            /** Item Id */
            item_id: number;
            /** Item Title */
            item_title: string | null;
            /**
             * Kind
             * @constant
             */
            kind: "item-link";
        };
        /** ItemListEntryRead */
        ItemListEntryRead: {
            /** Date Added */
            date_added: string | null;
            /** Description */
            description: string | null;
            /** Icon Image Path */
            icon_image_path: string | null;
            /** Id */
            id: number;
            /** Is Owned */
            is_owned: boolean;
            /** Item Type */
            item_type: string;
            /** Owned Copy Count */
            owned_copy_count: number;
            /** Release Date */
            release_date: string | null;
            /** Title */
            title: string;
        };
        /** ItemRead */
        ItemRead: {
            /**
             * Additional Editions
             * @default []
             */
            additional_editions: components["schemas"]["ItemEditionRead"][];
            /** Author Credits */
            author_credits: components["schemas"]["AuthorCreditRead"][];
            /** Barcodes */
            barcodes: components["schemas"]["BarcodeRead"][];
            /** Company Credits */
            company_credits: components["schemas"]["CompanyCreditRead"][];
            /**
             * Components
             * @default []
             */
            components: components["schemas"]["ComponentRead"][];
            /** Cover Image Path */
            cover_image_path: string | null;
            /** Description */
            description: string | null;
            /** Details */
            details: (components["schemas"]["BookDetailsRead"] | components["schemas"]["GameDetailsRead"] | components["schemas"]["FilmDetailsRead"] | components["schemas"]["BoardGameDetailsRead"] | components["schemas"]["JournalIssueDetailsRead"] | components["schemas"]["FigurineDetailsRead"] | components["schemas"]["MiniatureDetailsRead"] | components["schemas"]["LegoSetDetailsRead"] | components["schemas"]["HardwareDetailsRead"]) | null;
            digital_release: components["schemas"]["DigitalRelease"] | null;
            /** Display Title */
            readonly display_title: string;
            edition: components["schemas"]["EditionRead"] | null;
            format: components["schemas"]["FormatRead"] | null;
            /** Franchises */
            franchises: components["schemas"]["FranchiseRead"][];
            /** Genres */
            genres: components["schemas"]["GenreRead"][];
            /** Icon Image Path */
            icon_image_path: string | null;
            /** Id */
            id: number;
            /** Is Owned */
            is_owned: boolean | null;
            item_type: components["schemas"]["ItemTypeRead"];
            /** Languages */
            languages: components["schemas"]["ItemLanguageRead"][];
            /** Owned Copies */
            owned_copies: components["schemas"]["OwnedCopyRead"][];
            page_layout: components["schemas"]["ItemLayoutRead"] | null;
            /**
             * Platform Support
             * @default []
             */
            platform_support: components["schemas"]["PlatformSupportRead"][];
            /** Release Date */
            release_date: string | null;
            selected_language: components["schemas"]["LanguageRead"] | null;
            /** Tags */
            tags: components["schemas"]["TagRead"][];
            /** Titles */
            titles: components["schemas"]["TitleRead"][];
        };
        /** ItemTypeRead */
        ItemTypeRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /**
         * ItemTypeScopeRead
         * @description Item type with the formats and genres that apply to it (for form dropdowns).
         */
        ItemTypeScopeRead: {
            /** Description */
            description: string | null;
            /** Formats */
            formats: components["schemas"]["FormatRead"][];
            /** Genres */
            genres: components["schemas"]["GenreRead"][];
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /**
         * ItemUpdate
         * @description Partial update. Omitted = leave alone; a list = replace the whole collection.
         *     `details` is partial too, and its type_name must match the item's current type.
         */
        ItemUpdate: {
            /**
             * Additional Editions
             * @default []
             */
            additional_editions?: components["schemas"]["ItemEditionWrite"][];
            /** Author Credits */
            author_credits?: components["schemas"]["AuthorCreditCreate"][] | null;
            /** Barcodes */
            barcodes?: components["schemas"]["BarcodeCreate"][] | null;
            /** Company Credits */
            company_credits?: components["schemas"]["CompanyCreditCreate"][] | null;
            /** Components */
            components?: components["schemas"]["ComponentWrite"][];
            /** Cover Image Path */
            cover_image_path?: string | null;
            /** Description */
            description?: string | null;
            /** Details */
            details?: (components["schemas"]["BookDetailsCreate"] | components["schemas"]["GameDetailsCreate"] | components["schemas"]["FilmDetailsCreate"] | components["schemas"]["BoardGameDetailsCreate"] | components["schemas"]["JournalIssueDetailsCreate"] | components["schemas"]["FigurineDetailsCreate"] | components["schemas"]["MiniatureDetailsCreate"] | components["schemas"]["LegoSetDetailsCreate"] | components["schemas"]["HardwareDetailsUpdate"]) | null;
            digital_release?: components["schemas"]["DigitalRelease"] | null;
            edition?: components["schemas"]["EditionWrite"] | null;
            /** Format Id */
            format_id?: number | null;
            /** Franchise Ids */
            franchise_ids?: number[] | null;
            /** Genre Ids */
            genre_ids?: number[] | null;
            /** Icon Image Path */
            icon_image_path?: string | null;
            /** Is Owned */
            is_owned?: boolean | null;
            /** Languages */
            languages?: components["schemas"]["ItemLanguageCreate"][] | null;
            /** @description Omit to keep the layout; null restores the default page. */
            page_layout?: components["schemas"]["ItemLayoutWrite"] | null;
            /** Platform Support */
            platform_support?: components["schemas"]["PlatformSupportWrite"][];
            /** Release Date */
            release_date?: string | null;
            /** Selected Language Code */
            selected_language_code?: string | null;
            /** Tags */
            tags?: string[] | null;
            /** Titles */
            titles?: components["schemas"]["TitleCreate"][];
        };
        /** JournalIssueDetailsCreate */
        JournalIssueDetailsCreate: {
            /** Issue */
            issue?: string | null;
            /** Journal Id */
            journal_id?: number | null;
            /** Page Count */
            page_count?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "journal_issue";
        };
        /** JournalIssueDetailsRead */
        JournalIssueDetailsRead: {
            /** Issue */
            issue: string | null;
            journal: components["schemas"]["JournalRead"] | null;
            /** Page Count */
            page_count: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "journal_issue";
        };
        /** JournalRead */
        JournalRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** LanguageRead */
        LanguageRead: {
            /** Code */
            code: string;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** LayoutGalleryBlock */
        LayoutGalleryBlock: {
            /**
             * Column
             * @default main
             * @enum {string}
             */
            column?: "main" | "sidebar";
            /** Entries */
            entries: components["schemas"]["GalleryEntryWrite"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "gallery";
        };
        /** LayoutGalleryBlockRead */
        LayoutGalleryBlockRead: {
            /**
             * Column
             * @enum {string}
             */
            column: "main" | "sidebar";
            /** Entries */
            entries: components["schemas"]["GalleryEntryRead"][];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "gallery";
        };
        /** LayoutLinkBlock */
        LayoutLinkBlock: {
            /**
             * Column
             * @default main
             * @enum {string}
             */
            column?: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "link";
            /** Target Id */
            target_id: number;
            /**
             * Target Kind
             * @enum {string}
             */
            target_kind: "item" | "article" | "franchise";
        };
        /** LayoutLinkBlockRead */
        LayoutLinkBlockRead: {
            /**
             * Column
             * @enum {string}
             */
            column: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "link";
            /** Target Id */
            target_id: number;
            /**
             * Target Kind
             * @enum {string}
             */
            target_kind: "item" | "article" | "franchise";
            /** Target Title */
            target_title: string | null;
        };
        /** LayoutTextBlock */
        LayoutTextBlock: {
            /**
             * Column
             * @default main
             * @enum {string}
             */
            column?: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** LayoutTextBlockRead */
        LayoutTextBlockRead: {
            /**
             * Column
             * @enum {string}
             */
            column: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** LegoSetDetailsCreate */
        LegoSetDetailsCreate: {
            /** Number Of Pieces */
            number_of_pieces?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "lego_set";
        };
        /** LegoSetDetailsRead */
        LegoSetDetailsRead: {
            /** Number Of Pieces */
            number_of_pieces: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "lego_set";
        };
        /** MediaCopyPhotoRead */
        MediaCopyPhotoRead: {
            /** Copy Id */
            copy_id: number;
            /** Description */
            description: string | null;
            /** Name */
            name: string | null;
        };
        /** MediaFileRead */
        MediaFileRead: {
            /** Copy Photos */
            copy_photos: components["schemas"]["MediaCopyPhotoRead"][];
            /** Name */
            name: string;
            /** Path */
            path: string;
            /** Relative Path */
            relative_path: string;
            /** Size Bytes */
            size_bytes: number;
        };
        /** MiniatureDetailsCreate */
        MiniatureDetailsCreate: {
            /** Height */
            height?: number | null;
            /** Scale Id */
            scale_id?: number | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "miniature";
            /** Width */
            width?: number | null;
        };
        /** MiniatureDetailsRead */
        MiniatureDetailsRead: {
            /** Height */
            height: number | null;
            scale: components["schemas"]["ScaleRead"] | null;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            type_name: "miniature";
            /** Width */
            width: number | null;
        };
        /** ObservedDisc */
        ObservedDisc: {
            /** Catalog Id */
            catalog_id?: string | null;
            /** Layers */
            layers?: number | null;
            /** Original Version */
            original_version?: string | null;
            /** Ring Marks */
            ring_marks?: components["schemas"]["DiscRingMark"][] | null;
            /** Side */
            side?: string | null;
            /** Track Layout */
            track_layout?: string | null;
            /** Volume Id */
            volume_id?: string | null;
        };
        /** OwnedCopyCreate */
        OwnedCopyCreate: {
            /** Completeness */
            completeness?: ("complete" | "incomplete") | null;
            /** Condition Notes */
            condition_notes?: string | null;
            /** Condition Type Id */
            condition_type_id?: number | null;
            digital_entitlement?: components["schemas"]["DigitalEntitlement"] | null;
            digital_evidence?: components["schemas"]["DigitalCopyEvidence"] | null;
            firmware_resolution?: components["schemas"]["FirmwareResolution"] | null;
            /** Installed Firmware */
            installed_firmware?: string | null;
            /** Inventory */
            inventory?: components["schemas"]["InventoryWrite"][];
            /** Notes */
            notes?: string | null;
            /**
             * Request Id
             * Format: uuid
             */
            request_id: string;
            /** Service Events */
            service_events?: components["schemas"]["ServiceEventWrite"][];
            /** Test Events */
            test_events?: components["schemas"]["TestEventWrite"][];
            /** Unit Serial */
            unit_serial?: string | null;
        };
        /** OwnedCopyRead */
        OwnedCopyRead: {
            /** Completeness */
            completeness: ("complete" | "incomplete") | null;
            condition: components["schemas"]["ConditionRead"] | null;
            digital_entitlement: components["schemas"]["DigitalEntitlement"] | null;
            digital_evidence: components["schemas"]["DigitalCopyEvidence"] | null;
            /** Edition Id */
            edition_id: number | null;
            /** Firmware Conflicts */
            firmware_conflicts: components["schemas"]["FirmwareObservation"][];
            /** Firmware Evidence */
            firmware_evidence: components["schemas"]["FirmwareEvidence"][];
            /** Id */
            id: number;
            /** Installed Firmware */
            installed_firmware: string | null;
            /** Inventory */
            inventory: components["schemas"]["InventoryRead"][];
            /** Notes */
            notes: string | null;
            /** Photos */
            photos: components["schemas"]["CopyPhotoRead"][];
            /** Service Events */
            service_events: components["schemas"]["ServiceEventRead"][];
            /** Test Events */
            test_events: components["schemas"]["TestEventRead"][];
            /** Unit Serial */
            unit_serial: string | null;
        };
        /** OwnedCopyWrite */
        OwnedCopyWrite: {
            /** Completeness */
            completeness?: ("complete" | "incomplete") | null;
            /** Condition Notes */
            condition_notes?: string | null;
            /** Condition Type Id */
            condition_type_id?: number | null;
            digital_entitlement?: components["schemas"]["DigitalEntitlement"] | null;
            digital_evidence?: components["schemas"]["DigitalCopyEvidence"] | null;
            firmware_resolution?: components["schemas"]["FirmwareResolution"] | null;
            /** Installed Firmware */
            installed_firmware?: string | null;
            /** Inventory */
            inventory?: components["schemas"]["InventoryWrite"][];
            /** Notes */
            notes?: string | null;
            /** Service Events */
            service_events?: components["schemas"]["ServiceEventWrite"][];
            /** Test Events */
            test_events?: components["schemas"]["TestEventWrite"][];
            /** Unit Serial */
            unit_serial?: string | null;
        };
        /** Page[ItemListEntryRead] */
        Page_ItemListEntryRead_: {
            /** Items */
            items: components["schemas"]["ItemListEntryRead"][];
            /** Limit */
            limit: number;
            /** Offset */
            offset: number;
            /** Total */
            total: number;
        };
        /** PageLinkBlock */
        PageLinkBlock: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "link";
            /** Target Id */
            target_id: number;
            /**
             * Target Kind
             * @enum {string}
             */
            target_kind: "item" | "article" | "franchise";
        };
        /** PageLinkBlockRead */
        PageLinkBlockRead: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "link";
            /** Target Id */
            target_id: number;
            /**
             * Target Kind
             * @enum {string}
             */
            target_kind: "item" | "article" | "franchise";
            /** Target Title */
            target_title: string | null;
        };
        /** PlatformSupportRead */
        PlatformSupportRead: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            platform: components["schemas"]["GamePlatformRead"];
            /** Platform Id */
            platform_id: number;
            /** Restrictions */
            restrictions: string | null;
            /** Role */
            role: string;
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
            /** Source Locator */
            source_locator: string | null;
            /** Source Method */
            source_method: string;
            /**
             * Support
             * @enum {string}
             */
            support: "native" | "backward" | "adapter" | "limited" | "incompatible" | "unknown";
        };
        /** PlatformSupportWrite */
        PlatformSupportWrite: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Platform Id */
            platform_id: number;
            /** Restrictions */
            restrictions?: string | null;
            /** Role */
            role: string;
            /** Source Id */
            source_id?: string | null;
            /**
             * Support
             * @enum {string}
             */
            support: "native" | "backward" | "adapter" | "limited" | "incompatible" | "unknown";
        };
        /** Preview */
        Preview: {
            /** App Version */
            app_version: string;
            /** Conflicts */
            conflicts: string[];
            /** Created At */
            created_at: string;
            /** File Count */
            file_count: number;
            /** Missing */
            missing: string[];
            /**
             * Mode
             * @enum {string}
             */
            mode: "full" | "database" | "media";
            /** Removed */
            removed: string[];
            /** Size Bytes */
            size_bytes: number;
            /** Source Schema */
            source_schema: number | null;
            /** Target Schema */
            target_schema: number | null;
            /** Token */
            token: string;
        };
        /** Receipt */
        Receipt: {
            /**
             * Mode
             * @enum {string}
             */
            mode: "full" | "database" | "media";
            /** Token */
            token: string;
        };
        /** ReferenceCreate */
        ReferenceCreate: {
            /** Item Type */
            item_type?: string | null;
            /** Name */
            name: string;
        };
        /** RestoreRequest */
        RestoreRequest: {
            /** Token */
            token: string;
        };
        /** RestoreStatus */
        RestoreStatus: {
            /** Mode */
            mode: ("full" | "database" | "media") | null;
            /**
             * State
             * @enum {string}
             */
            state: "restored" | "rolled_back" | "busy" | "restart_required" | "unknown";
        };
        /** SaveMemoryReportRead */
        SaveMemoryReportRead: {
            /** Source */
            source: string | null;
            /** Technology */
            technology: string;
        };
        /** SaveMemoryReportWrite */
        SaveMemoryReportWrite: {
            /** Source */
            source?: string | null;
            /** Technology */
            technology: string;
        };
        /** ScaleRead */
        ScaleRead: {
            /** Id */
            id: number;
            /** Scale */
            scale: string;
        };
        /** SearchCheck */
        SearchCheck: {
            /**
             * Checked At
             * Format: date-time
             */
            checked_at: string;
            /** Url */
            url: string;
        };
        /** SearchRead */
        SearchRead: {
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Last Checked At */
            last_checked_at: string | null;
            /** Name */
            name: string;
            /** Url */
            url: string;
        };
        /** SearchWrite */
        SearchWrite: {
            /** Name */
            name: string;
            previous?: components["schemas"]["SearchRead"] | null;
            /** Url */
            url: string;
        };
        /** SectionBlock */
        SectionBlock: {
            /**
             * Column
             * @default main
             * @enum {string}
             */
            column?: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "section";
            /**
             * Section
             * @enum {string}
             */
            section: "info" | "description" | "copies" | "cover" | "languages" | "barcodes";
        };
        /** SectionBlockRead */
        SectionBlockRead: {
            /**
             * Column
             * @enum {string}
             */
            column: "main" | "sidebar";
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            kind: "section";
            /**
             * Section
             * @enum {string}
             */
            section: "info" | "description" | "copies" | "cover" | "languages" | "barcodes";
        };
        /** ServiceEventFacts */
        ServiceEventFacts: {
            /** Event Date */
            event_date?: string | null;
            /** History */
            history?: string | null;
            /** Next Check */
            next_check?: string | null;
            /** Notes */
            notes?: string | null;
            /** Pre Service Condition */
            pre_service_condition?: string | null;
            /** Replacement */
            replacement?: string | null;
            /** Results */
            results?: string | null;
            /** Symptom */
            symptom?: string | null;
            /** Work */
            work?: string | null;
        };
        /** ServiceEventRead */
        ServiceEventRead: {
            data: components["schemas"]["ServiceEventFacts"];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Inventory Id */
            inventory_id: string | null;
            /**
             * Kind
             * @default service
             * @constant
             */
            kind: "service";
            /**
             * Recorded At
             * Format: date-time
             */
            recorded_at: string;
            /**
             * Schema Rev
             * @default 1
             * @constant
             */
            schema_rev: 1;
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
        };
        /** ServiceEventWrite */
        ServiceEventWrite: {
            data: components["schemas"]["DatedServiceFacts"];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Inventory Id */
            inventory_id?: string | null;
            /**
             * Kind
             * @default service
             * @constant
             */
            kind?: "service";
            /**
             * Schema Rev
             * @default 1
             * @constant
             */
            schema_rev?: 1;
        };
        /** TagRead */
        TagRead: {
            /** Description */
            description: string | null;
            /** Id */
            id: number;
            /** Name */
            name: string;
        };
        /** TestEventFacts */
        TestEventFacts: {
            /** Event Date */
            event_date?: string | null;
            /** Function */
            function?: string | null;
            /** Model */
            model?: string | null;
            /** Next Check */
            next_check?: string | null;
            /** Notes */
            notes?: string | null;
            /** Result */
            result?: ("pass" | "fail" | "intermittent" | "untested") | null;
            /** Setup */
            setup?: string | null;
            /** Symptom */
            symptom?: string | null;
        };
        /** TestEventRead */
        TestEventRead: {
            data: components["schemas"]["TestEventFacts"];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Inventory Id */
            inventory_id: string | null;
            /**
             * Kind
             * @default test
             * @constant
             */
            kind: "test";
            /**
             * Recorded At
             * Format: date-time
             */
            recorded_at: string;
            /**
             * Schema Rev
             * @default 1
             * @constant
             */
            schema_rev: 1;
            /**
             * Source Id
             * Format: uuid
             */
            source_id: string;
        };
        /** TestEventWrite */
        TestEventWrite: {
            data: components["schemas"]["DatedTestFacts"];
            /**
             * Id
             * Format: uuid
             */
            id: string;
            /** Inventory Id */
            inventory_id?: string | null;
            /**
             * Kind
             * @default test
             * @constant
             */
            kind?: "test";
            /**
             * Schema Rev
             * @default 1
             * @constant
             */
            schema_rev?: 1;
        };
        /** TextBlockCreate */
        TextBlockCreate: {
            /**
             * Kind
             * @constant
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** TextBlockRead */
        TextBlockRead: {
            /** Id */
            id: number;
            /**
             * Kind
             * @constant
             */
            kind: "text";
            /** Text */
            text: string;
        };
        /** TitleCreate */
        TitleCreate: {
            /** Language Code */
            language_code: string;
            /** Short Text */
            short_text?: string | null;
            /** Title Text */
            title_text: string;
        };
        /** TitleRead */
        TitleRead: {
            /** Id */
            id: number;
            language: components["schemas"]["LanguageRead"] | null;
            /** Short Text */
            short_text: string | null;
            /** Title Text */
            title_text: string;
        };
        /** ValidationError */
        ValidationError: {
            /** Context */
            ctx?: Record<string, never>;
            /** Input */
            input?: unknown;
            /** Location */
            loc: (string | number)[];
            /** Message */
            msg: string;
            /** Error Type */
            type: string;
        };
        /** WantedItemRead */
        WantedItemRead: {
            /** Date Added */
            date_added: string | null;
            /** Description */
            description: string | null;
            /** Edition Label */
            edition_label: string | null;
            /** Format Name */
            format_name: string | null;
            /** Icon Image Path */
            icon_image_path: string | null;
            /** Id */
            id: number;
            /** Is Owned */
            is_owned: boolean;
            /** Item Type */
            item_type: string;
            /** Owned Copy Count */
            owned_copy_count: number;
            /** Platform Name */
            platform_name: string | null;
            /** Release Date */
            release_date: string | null;
            /** Title */
            title: string;
        };
        /** WantedRead */
        WantedRead: {
            /**
             * Added At
             * Format: date-time
             */
            added_at: string;
            item: components["schemas"]["WantedItemRead"];
            /** Searches */
            searches: components["schemas"]["SearchRead"][];
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    list_articles_articles__get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArticleSummary"][];
                };
            };
        };
    };
    create_article_articles__post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ArticleCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArticleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_article_articles__article_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                article_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArticleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_article_articles__article_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                article_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ArticleUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ArticleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    download_backups_download__token__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/zip": string;
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    export_backups_export__mode__post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                mode: "full" | "database" | "media";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Download"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    last_restore_backups_last_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Receipt"] | null;
                };
            };
        };
    };
    preview_backups_preview_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/zip": string;
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Preview"];
                };
            };
        };
    };
    cancel_backups_preview__token__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                token: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    restore_backups_restore_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Confirmation"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Receipt"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    restore_status_backups_status_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RestoreRequest"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RestoreStatus"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_pages_custom_pages__get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomPageSummary"][];
                };
            };
        };
    };
    create_page_custom_pages__post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CustomPageCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomPageRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_page_custom_pages__page_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                page_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomPageRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_page_custom_pages__page_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                page_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CustomPageWrite"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomPageRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_franchise_pages_franchise_pages__get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FranchisePageSummary"][];
                };
            };
        };
    };
    get_franchise_page_franchise_pages__franchise_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                franchise_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FranchisePageRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_franchise_page_franchise_pages__franchise_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                franchise_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FranchisePageWrite"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FranchisePageRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_item_items__post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ItemCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_item_items__item_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_item_items__item_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_item_items__item_id__patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ItemUpdate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_copy_items__item_id__copies_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OwnedCopyCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    update_copy_items__item_id__copies__copy_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                copy_id: number;
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OwnedCopyWrite"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    delete_copy_items__item_id__copies__copy_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                copy_id: number;
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_copy_with_photos_items__item_id__copies_with_photos_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_save_copy_with_photos_items__item_id__copies_with_photos_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_cover_items__item_id__cover_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_upload_cover_items__item_id__cover_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    upload_icon_items__item_id__icon_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "multipart/form-data": components["schemas"]["Body_upload_icon_items__item_id__icon_post"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    generate_icon_from_cover_items__item_id__icon_from_cover_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    item_list_items_itemlist_get: {
        parameters: {
            query?: {
                /** @description Inclusive earliest date added. */
                date_added_from?: string | null;
                /** @description Inclusive latest date added. */
                date_added_to?: string | null;
                is_owned?: boolean | null;
                item_type?: string | null;
                limit?: number;
                offset?: number;
                /** @description Text contained in any title or short title, case-insensitive. */
                q?: string;
                /** @description Inclusive earliest release date. */
                release_date_from?: string | null;
                /** @description Inclusive latest release date. */
                release_date_to?: string | null;
                sort_by?: ("title" | "release_date" | "date_added") | null;
                sort_direction?: "asc" | "desc";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Page_ItemListEntryRead_"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_media_media__get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MediaFileRead"][];
                };
            };
        };
    };
    handler_reference_author_roles_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorRoleRead"][];
                };
            };
        };
    };
    create_author_roles_reference_author_roles_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorRoleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    authors_reference_authors_get: {
        parameters: {
            query?: {
                limit?: number;
                /** @description name contains */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorRead"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_barcode_types_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BarcodeTypeRead"][];
                };
            };
        };
    };
    create_barcode_types_reference_barcode_types_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BarcodeTypeRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    companies_reference_companies_get: {
        parameters: {
            query?: {
                limit?: number;
                /** @description name contains */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompanyRead"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_company_roles_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompanyRoleRead"][];
                };
            };
        };
    };
    create_company_roles_reference_company_roles_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CompanyRoleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_condition_types_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConditionTypeRead"][];
                };
            };
        };
    };
    formats_reference_formats_get: {
        parameters: {
            query?: {
                /** @description item type name */
                item_type?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormatRead"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_formats_reference_formats_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FormatRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_franchises_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FranchiseRead"][];
                };
            };
        };
    };
    create_franchises_reference_franchises_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FranchiseRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_game_platforms_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GamePlatformRead"][];
                };
            };
        };
    };
    create_game_platforms_reference_game_platforms_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GamePlatformRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    genres_reference_genres_get: {
        parameters: {
            query?: {
                /** @description item type name */
                item_type?: string | null;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GenreRead"][];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    create_genres_reference_genres_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GenreRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    item_types_reference_item_types_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ItemTypeScopeRead"][];
                };
            };
        };
    };
    handler_reference_journals_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JournalRead"][];
                };
            };
        };
    };
    create_journals_reference_journals_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["JournalRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_languages_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LanguageRead"][];
                };
            };
        };
    };
    handler_reference_scales_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScaleRead"][];
                };
            };
        };
    };
    create_scales_reference_scales_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ScaleRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    handler_reference_tags_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TagRead"][];
                };
            };
        };
    };
    create_tags_reference_tags_post: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReferenceCreate"];
            };
        };
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TagRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    list_wanted_wanted__get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WantedRead"][];
                };
            };
        };
    };
    add_wanted_wanted__item_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_wanted_wanted__item_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    get_search_wanted__item_id__searches__search_id__get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
                search_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SearchRead"];
                };
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    save_search_wanted__item_id__searches__search_id__put: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
                search_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SearchWrite"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    remove_search_wanted__item_id__searches__search_id__delete: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
                search_id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
    mark_checked_wanted__item_id__searches__search_id__check_post: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                item_id: number;
                search_id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SearchCheck"];
            };
        };
        responses: {
            /** @description Successful Response */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Validation Error */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HTTPValidationError"];
                };
            };
        };
    };
}
