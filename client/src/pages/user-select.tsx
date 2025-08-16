import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { User } from "@shared/schema";
import { useLocation } from "wouter";

export default function UserSelect() {
  const [, setLocation] = useLocation();
  
  // Fetch users
  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const handleSelectUser = (userId: string) => {
    localStorage.setItem("currentUserId", userId);
    setLocation("/chat");
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-semibold text-gray-900">
            Choose Your Identity
          </CardTitle>
          <p className="text-gray-600 text-sm mt-2">
            Select who you want to chat as
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {users.map((user) => (
            <Button
              key={user.id}
              onClick={() => handleSelectUser(user.id)}
              variant="outline"
              className="w-full h-16 flex items-center justify-start space-x-4 p-4 hover:bg-blue-50 hover:border-blue-200 transition-colors"
              data-testid={`button-select-user-${user.id}`}
            >
              <Avatar className="w-10 h-10">
                <AvatarFallback className="bg-ios-blue text-white text-sm font-medium">
                  {user.username.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="text-left">
                <div className="font-medium text-gray-900" data-testid={`text-username-${user.id}`}>
                  {user.username}
                </div>
                <div className="text-sm text-gray-500">
                  {user.id === "user1" ? "Person 1" : "Person 2"}
                </div>
              </div>
            </Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}