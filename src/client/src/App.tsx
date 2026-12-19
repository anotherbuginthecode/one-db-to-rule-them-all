import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Chat } from "@/features/chat"
import { Pages } from "@/features/pages"

export function App() {
  return (
    <main className="mx-auto max-w-3xl p-4">
      <h1 className="mb-4 text-2xl font-semibold">One DB to rule them all</h1>
      <Tabs defaultValue="chat">
        <TabsList>
          <TabsTrigger value="chat">Chat</TabsTrigger>
          <TabsTrigger value="pages">Pages</TabsTrigger>
        </TabsList>
        {/* forceMount keeps a chat or an ingestion alive when you switch tab. */}
        <TabsContent value="chat" forceMount className="data-[state=inactive]:hidden">
          <Chat />
        </TabsContent>
        <TabsContent value="pages" forceMount className="data-[state=inactive]:hidden">
          <Pages />
        </TabsContent>
      </Tabs>
    </main>
  )
}
