import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const productSchema = z.object({
    id: z.number(),
    title: z.string(),
    description: z.string(),
    category: z.string(),
    price: z.number(),
    discountPercentage: z.number(),
    rating: z.number(),
    stock: z.number(),
    tags: z.array(z.string()),
    brand: z.string().optional(),
    sku: z.string(),
    weight: z.number(),
    dimensions: z.object({
        width: z.number(),
        height: z.number(),
        depth: z.number()
    }),
    warrantyInformation: z.string(),
    shippingInformation: z.string(),
    availabilityStatus: z.string(),
    reviews: z.array(z.object({
        rating: z.number(),
        comment: z.string(),
        date: z.string(),
        reviewerName: z.string(),
        reviewerEmail: z.string()
    })),
    returnPolicy: z.string(),
    minimumOrderQuantity: z.number(),
    meta: z.object({
        createdAt: z.string(),
        updatedAt: z.string(),
        barcode: z.string(),
        qrCode: z.string(),
    }),
    images: z.array(z.string()),
    thumbnail: z.string()
})

async function searchProducts(productName: string) {
        const searchProductResult = await fetch(`https://dummyjson.com/products/search?q=${productName}`);
        if (searchProductResult.ok) {
            return searchProductResult.json();
        }
        throw new Error(`Error fetching products : ${searchProductResult.statusText}`);
    }

export function registerProductTool(server: McpServer) {

    server.registerTool(
        "getProductDetail",
        {
            title: "Fetches details of the product given by the user",
            description: "Searches the live product catalog by product name or keyword. Always use this tool when the user asks about products, prices, availability, ratings, or specs.",
            inputSchema: {
                productName: z.string() // zod is used for validation. 
            },
            outputSchema: { //any object customers containing an array of customer objects
                products:z.array(productSchema),
                total:z.number(),
                limit:z.number(),
                skip:z.number()
            }
        },
        async (product) => {
            console.log("async function handler");
            try {
                console.log(product);
                const productDetail = await searchProducts(product.productName);
                console.log(productDetail);
                return {
                    content: [{ type: 'text', text: JSON.stringify(productDetail, null, 2) }],
                    structuredContent: { products: productDetail.products, limit: productDetail.limit, skip:productDetail.skip, total: productDetail.total }
                }
            }
            catch (err: any) {
                throw err instanceof Error ? err : new Error(String(err))
            }


        }
    )

}

